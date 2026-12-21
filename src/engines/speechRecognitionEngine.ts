import type { SpeechProviderId } from '../types/app';

// Provider-independent Real-Time Speech-to-Text Engine.
// Supports:
//   - 'web-speech': Built-in browser SpeechRecognition API (continuous interim + final results)
//   - 'deepgram-ws': Deepgram streaming WebSocket (real API key required via secure backend / Electron IPC)
//   - 'manual': No active STT; operator pastes/types lines manually for testing/cueing
// Never fabricates or fakes live transcription when no real provider is available.

export interface SpeechCallbacks {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onStatus: (status: 'active' | 'stopped' | 'reconnecting') => void;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getWebSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isWebSpeechSupported(): boolean {
  return Boolean(getWebSpeechCtor());
}

function downsampleTo16kPcm(float32: Float32Array, inputRate: number): ArrayBuffer {
  const ratio = inputRate / 16000;
  const newLen = Math.round(float32.length / ratio);
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const idx = Math.min(float32.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, float32[idx]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out.buffer;
}

export class SpeechRecognitionEngine {
  private active = false;
  private paused = false;
  private recognition: SpeechRecognitionLike | null = null;
  private ws: WebSocket | null = null;
  private pcmCtx: AudioContext | null = null;
  private pcmProcessor: ScriptProcessorNode | null = null;
  private pcmSource: MediaStreamAudioSourceNode | null = null;

  async start(
    provider: SpeechProviderId,
    stream: MediaStream | null,
    callbacks: SpeechCallbacks
  ): Promise<void> {
    this.stop();
    this.active = true;
    this.paused = false;

    if (provider === 'manual') {
      callbacks.onStatus('stopped');
      return;
    }

    if (provider === 'web-speech') {
      const Ctor = getWebSpeechCtor();
      if (!Ctor) {
        this.active = false;
        callbacks.onError(
          'Browser Web Speech API is unavailable in this browser. Switch to Chrome/Edge, configure Deepgram Live in Settings, or use Manual Input.'
        );
        callbacks.onStatus('stopped');
        return;
      }
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      this.recognition = rec;

      rec.onresult = (ev) => {
        if (!this.active || this.paused) return;
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const chunk = res[0]?.transcript || '';
          if (res.isFinal) {
            const cleaned = chunk.trim();
            if (cleaned) callbacks.onFinal(cleaned);
          } else {
            interim += chunk;
          }
        }
        callbacks.onPartial(interim.trim());
      };

      rec.onerror = (ev) => {
        if (!this.active) return;
        if (ev.error === 'no-speech' || ev.error === 'aborted') return;
        if (ev.error === 'not-allowed') {
          callbacks.onError('Microphone permission denied by browser.');
          this.stop();
          return;
        }
        callbacks.onError(`Speech recognition notice: ${ev.error}`);
      };

      rec.onend = () => {
        if (this.active && !this.paused && this.recognition === rec) {
          callbacks.onStatus('reconnecting');
          window.setTimeout(() => {
            if (!this.active || this.paused || this.recognition !== rec) return;
            try {
              rec.start();
              callbacks.onStatus('active');
            } catch {
              // ignore restart collision
            }
          }, 250);
        }
      };

      try {
        rec.start();
        callbacks.onStatus('active');
      } catch (err) {
        callbacks.onError(err instanceof Error ? err.message : 'Unable to start speech recognition.');
        this.active = false;
      }
      return;
    }

    if (provider === 'deepgram-ws') {
      if (!stream) {
        this.active = false;
        callbacks.onError('No audio stream active. Select a microphone or USB mixer input first.');
        return;
      }

      let apiKey: string | undefined;
      try {
        if (window.churchflowDesktop) {
          const res = await window.churchflowDesktop.getDeepgramToken();
          apiKey = res.apiKey;
          if (!apiKey) throw new Error(res.error || 'No Deepgram API key configured.');
        } else {
          const res = await fetch('/api/ai/deepgram-token');
          const data = await res.json();
          if (!res.ok || !data.apiKey) {
            throw new Error(
              data.error || 'Configure DEEPGRAM_API_KEY in AI Provider Settings to enable Deepgram Live streaming.'
            );
          }
          apiKey = data.apiKey;
        }
      } catch (err) {
        this.active = false;
        callbacks.onError(
          err instanceof Error
            ? err.message
            : 'Deepgram API key is not configured. Open Settings → AI Providers to configure.'
        );
        callbacks.onStatus('stopped');
        return;
      }

      const wsUrl =
        'wss://api.deepgram.com/v1/listen?model=nova-2&language=en&punctuate=true&smart_format=true&interim_results=true&encoding=linear16&sample_rate=16000&endpointing=350';
      const ws = new WebSocket(wsUrl, ['token', apiKey!]);
      this.ws = ws;

      ws.onopen = () => {
        if (!this.active) {
          ws.close();
          return;
        }
        callbacks.onStatus('active');
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        this.pcmCtx = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        this.pcmSource = src;
        this.pcmProcessor = proc;

        proc.onaudioprocess = (ev) => {
          if (!this.active || this.paused || ws.readyState !== WebSocket.OPEN) return;
          const channel = ev.inputBuffer.getChannelData(0);
          ws.send(downsampleTo16kPcm(channel, ctx.sampleRate));
        };
        src.connect(proc);
        proc.connect(ctx.destination);
      };

      ws.onmessage = (msg) => {
        if (!this.active || this.paused) return;
        try {
          const data = JSON.parse(msg.data);
          const alt = data.channel?.alternatives?.[0];
          const text = String(alt?.transcript || '').trim();
          if (!text) return;
          if (data.is_final) {
            callbacks.onFinal(text);
            callbacks.onPartial('');
          } else {
            callbacks.onPartial(text);
          }
        } catch {
          // ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        callbacks.onError('Deepgram WebSocket connection error. Verify your API key and internet connection.');
      };

      ws.onclose = () => {
        if (this.active) callbacks.onStatus('stopped');
      };
    }
  }

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  stop() {
    this.active = false;
    this.paused = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
    this.pcmSource?.disconnect();
    this.pcmProcessor?.disconnect();
    this.pcmSource = null;
    this.pcmProcessor = null;
    if (this.pcmCtx) {
      this.pcmCtx.close().catch(() => {});
      this.pcmCtx = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
