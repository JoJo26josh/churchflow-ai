// Real-Time Audio Input Engine using Web Audio API & browser media device APIs.
// Supports computer microphones, USB microphones, USB audio interfaces, USB digital mixers,
// and system audio/loopback capture via browser display media permissions (or Electron desktopCapturer).
// Does NOT record or store live pastor audio permanently.

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
  kind: 'audioinput' | 'system-loopback';
}

export interface AudioTelemetry {
  rms: number; // 0..1
  peak: number; // 0..1
  db: number; // -60..0
  clipping: boolean;
  connected: boolean;
  deviceLabel: string;
}

export interface AudioStartOptions {
  deviceId?: string;
  sourceMode?: 'device' | 'system-audio';
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  monitorEnabled?: boolean;
}

export function isSystemAudioCaptureSupported(): boolean {
  return Boolean(typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function');
}

export async function requestMicrophonePermission(): Promise<{ ok: boolean; error?: string }> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { ok: false, error: 'Microphone APIs are not available in this browser (requires HTTPS or localhost).' };
  }
  try {
    const tmp = await navigator.mediaDevices.getUserMedia({ audio: true });
    tmp.getTracks().forEach((t) => t.stop());
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Microphone permission denied.',
    };
  }
}

export class AudioInputEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;
  private rafId: number | null = null;
  private peakHold = 0;
  private lastPeakTime = 0;
  private activeLabel = '';
  private onTelemetry?: (t: AudioTelemetry) => void;
  private onInterrupted?: (reason: string) => void;
  private lastOpts: AudioStartOptions | null = null;
  private deviceChangeHandler: (() => void) | null = null;

  async enumerateInputs(): Promise<AudioDeviceOption[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs: AudioDeviceOption[] = devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, idx) => ({
        deviceId: d.deviceId || `input-${idx}`,
        label: d.label || `Audio Input ${idx + 1} (Grant mic permission to reveal device name)`,
        kind: 'audioinput',
      }));
    return inputs;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  getActiveLabel(): string {
    return this.activeLabel;
  }

  async start(
    opts: AudioStartOptions,
    callbacks: {
      onTelemetry: (t: AudioTelemetry) => void;
      onInterrupted?: (reason: string) => void;
    }
  ): Promise<{ deviceLabel: string }> {
    this.stop();
    this.onTelemetry = callbacks.onTelemetry;
    this.onInterrupted = callbacks.onInterrupted;
    this.lastOpts = opts;

    if (!navigator.mediaDevices) {
      throw new Error('Audio input APIs are unavailable in this browser context.');
    }

    let mediaStream: MediaStream;
    if (opts.sourceMode === 'system-audio') {
      if (!navigator.mediaDevices.getDisplayMedia) {
        throw new Error('System audio capture is not supported by this browser. Use a loopback virtual audio input device instead.');
      }
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        displayStream.getTracks().forEach((t) => t.stop());
        throw new Error('No system audio track was shared. Enable "Share system audio" in the capture dialog.');
      }
      // Keep only audio tracks to minimize overhead
      displayStream.getVideoTracks().forEach((t) => t.stop());
      mediaStream = new MediaStream(audioTracks);
      this.activeLabel = audioTracks[0].label || 'System Audio Loopback';
    } else {
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: opts.echoCancellation ?? false,
        noiseSuppression: opts.noiseSuppression ?? false,
        autoGainControl: opts.autoGainControl ?? false,
        channelCount: { ideal: 1 },
      };
      if (opts.deviceId && opts.deviceId !== 'default') {
        audioConstraints.deviceId = { exact: opts.deviceId };
      }
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
      const track = mediaStream.getAudioTracks()[0];
      this.activeLabel = track?.label || 'Selected Microphone / Audio Interface';
    }

    this.stream = mediaStream;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.sourceNode = this.ctx.createMediaStreamSource(mediaStream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.72;

    this.monitorGain = this.ctx.createGain();
    this.monitorGain.gain.value = opts.monitorEnabled ? 0.65 : 0;

    this.sourceNode.connect(this.analyser);
    this.sourceNode.connect(this.monitorGain);
    this.monitorGain.connect(this.ctx.destination);

    // Watch track disconnection (e.g., USB mixer unplugged)
    const audioTrack = mediaStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.addEventListener('ended', () => {
        this.onInterrupted?.(`Audio input disconnected: ${this.activeLabel}`);
        this.emitTelemetry(0, 0, -60, false, false);
      });
    }

    this.deviceChangeHandler = () => {
      const currentTrack = this.stream?.getAudioTracks()[0];
      if (!currentTrack || currentTrack.readyState === 'ended') {
        this.onInterrupted?.('Audio device changed or disconnected. Attempting reconnect…');
      }
    };
    navigator.mediaDevices.addEventListener?.('devicechange', this.deviceChangeHandler);

    this.loopMeter();
    return { deviceLabel: this.activeLabel };
  }

  setMonitorEnabled(enabled: boolean) {
    if (this.monitorGain && this.ctx) {
      this.monitorGain.gain.setTargetAtTime(enabled ? 0.65 : 0, this.ctx.currentTime, 0.03);
    }
  }

  async runAudioTest(durationMs = 2600): Promise<{ peakDb: number; signalDetected: boolean }> {
    if (!this.analyser) {
      throw new Error('Start listening or connect an audio input first to run the signal test.');
    }
    const buf = new Float32Array(this.analyser.fftSize);
    let maxRms = 0;
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const step = () => {
        if (!this.analyser || performance.now() - start >= durationMs) {
          resolve();
          return;
        }
        this.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        if (rms > maxRms) maxRms = rms;
        requestAnimationFrame(step);
      };
      step();
    });
    const peakDb = maxRms > 0.0001 ? Math.max(-60, 20 * Math.log10(maxRms)) : -60;
    return { peakDb: Math.round(peakDb * 10) / 10, signalDetected: peakDb > -48 };
  }

  async tryReconnect(): Promise<boolean> {
    if (!this.lastOpts || !this.onTelemetry) return false;
    try {
      await this.start(this.lastOpts, {
        onTelemetry: this.onTelemetry,
        onInterrupted: this.onInterrupted,
      });
      return true;
    } catch {
      return false;
    }
  }

  private loopMeter() {
    if (!this.analyser) return;
    const buf = new Float32Array(this.analyser.fftSize);
    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      let peak = 0;
      for (let i = 0; i < buf.length; i++) {
        const abs = Math.abs(buf[i]);
        if (abs > peak) peak = abs;
        sum += buf[i] * buf[i];
      }
      const rms = Math.sqrt(sum / buf.length);
      const db = rms > 0.00001 ? Math.max(-60, Math.min(0, 20 * Math.log10(rms))) : -60;
      const now = performance.now();
      if (peak > this.peakHold || now - this.lastPeakTime > 1200) {
        this.peakHold = peak;
        this.lastPeakTime = now;
      }
      this.emitTelemetry(rms, this.peakHold, db, peak >= 0.96, true);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private emitTelemetry(rms: number, peak: number, db: number, clipping: boolean, connected: boolean) {
    this.onTelemetry?.({
      rms: Math.min(1, rms * 3.2),
      peak: Math.min(1, peak),
      db,
      clipping,
      connected,
      deviceLabel: this.activeLabel,
    });
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.deviceChangeHandler) {
      navigator.mediaDevices?.removeEventListener?.('devicechange', this.deviceChangeHandler);
      this.deviceChangeHandler = null;
    }
    this.sourceNode?.disconnect();
    this.analyser?.disconnect();
    this.monitorGain?.disconnect();
    this.sourceNode = null;
    this.analyser = null;
    this.monitorGain = null;
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.peakHold = 0;
    this.emitTelemetry(0, 0, -60, false, false);
  }
}
