import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  RefreshCw,
  Volume2,
  VolumeX,
  Search,
  Plus,
  ExternalLink,
  Palette,
  BookOpen,
  Settings,
  Download,
  Lock,
  Unlock,
  Trash2,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Monitor,
  AlertTriangle,
  Sparkles,
  Send,
  History,
  CheckCircle2,
  Radio,
  Laptop,
  Activity,
  Smartphone,
  Tv,
  Star,
  Clock,
} from 'lucide-react';
import {
  DEFAULT_PREFERENCES,
  deleteCustomTheme,
  ensureTranslationReady,
  getDbStatus,
  getPreferences,
  initBibleDb,
  listHistory,
  listThemes,
  listTranslations,
  loadFullKjvBible,
  lookupScriptureGroup,
  recordHistory,
  savePreferences,
  saveTheme,
  searchBibleVerses,
  stepScripturePosition,
  subscribeDbStatus,
} from '../services/bibleDb';
import {
  AudioInputEngine,
  isSystemAudioCaptureSupported,
  requestMicrophonePermission,
  type AudioDeviceOption,
  type AudioTelemetry,
} from '../engines/audioInputEngine';
import { SpeechRecognitionEngine, isWebSpeechSupported } from '../engines/speechRecognitionEngine';
import { analyzeTranscriptUtterance, resetSermonContext } from '../engines/semanticSearchEngine';
import { detectVoiceNavCommand } from '../engines/voiceCommandEngine';
import {
  getDefaultLiveOutputState,
  openProjectorDisplay,
  publishLiveOutput,
} from '../engines/presentationEngine';
import {
  BIBLE_BOOKS,
  getReferenceSuggestions,
  parseBibleReference,
  tryExpandBookPrefix,
  type ReferenceSuggestion,
} from '../lib/bibleData';
import {
  loadPersistedStageState,
  makeStageNote,
  openStageDisplay,
  publishStageState,
} from '../engines/stageSync';
import type {
  AiProviderStatus,
  AppPreferences,
  BibleDbStatus,
  BibleTranslation,
  BibleVerse,
  DesktopDisplayInfo,
  DetectionStatus,
  DetectionType,
  HistoryEntry,
  LiveOutputState,
  NdiStatusInfo,
  QueueItem,
  RemoteCommand,
  RemoteDeviceInfo,
  RemoteHostInfo,
  ScriptureGroup,
  ScriptureTheme,
  SpeechProviderId,
  StageDisplayState,
  TranscriptSegment,
  VoiceNavCommand,
  FavoriteScripture,
  OutputScreenConfig,
  RemoteDetectionItem,
  RemoteDetectionStatus,
} from '../types/app';
import { SlideCanvas } from './SlideCanvas';
import { ManualBibleNav } from './ManualBibleNav';
import { BibleAssistantChat } from './BibleAssistantChat';
import { ThemeEditorModal } from './ThemeEditorModal';
import { TranslationsModal } from './TranslationsModal';
import { SettingsModal } from './SettingsModal';
import { RemoteHostModal } from './RemoteHostModal';
import { OutputsModal } from './OutputsModal';
import { LicenseModal, LICENSE_STORAGE_KEY } from './LicenseModal';
import { Logo } from './Logo';
import { useToast } from '../context/ToastContext';
import { loadFavorites, makeFavoriteId, toggleFavorite } from '../services/favoritesStore';
import { recordDiagnostic } from '../services/diagnostics';
import { correctBibleTranscript } from '../engines/bibleSpeechCorrector';
import { getTranslationDisplayName } from '../engines/translationAliases';
import { CloudRemoteHost } from '../engines/cloudRemoteHost';
import { loadOutputsConfig, saveOutputsConfig, subscribeOutputsConfig } from '../services/outputsStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DETECTION_BADGE: Record<DetectionType, { label: string; cls: string }> = {
  exact_reference: { label: 'AI REF', cls: 'border-amber-400/60 bg-amber-400/20 text-amber-200' },
  exact_quotation: { label: 'QUOTATION', cls: 'border-yellow-400/50 bg-yellow-400/15 text-yellow-200' },
  bible_story: { label: 'AI STORY', cls: 'border-yellow-400/50 bg-yellow-400/15 text-yellow-200' },
  semantic_match: { label: 'AI CONTEXT', cls: 'border-amber-400/40 bg-amber-500/10 text-amber-200' },
  related_teaching: { label: 'TEACHING', cls: 'border-amber-400/40 bg-amber-500/10 text-amber-200' },
};

const STATUS_META: Record<DetectionStatus, { label: string; dot: string; cls: string }> = {
  idle: { label: 'STANDBY', dot: 'bg-slate-500', cls: 'border-charcoal-600 bg-charcoal-850 text-slate-300' },
  listening: { label: 'LISTENING', dot: 'bg-emerald-400 animate-pulse', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  transcribing: { label: 'TRANSCRIBING', dot: 'bg-sky-400 animate-pulse', cls: 'border-sky-500/40 bg-sky-500/10 text-sky-300' },
  searching: { label: 'SEARCHING BIBLE', dot: 'bg-indigo-400 animate-pulse', cls: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300' },
  detected: { label: 'SCRIPTURE DETECTED', dot: 'bg-purple-400', cls: 'border-purple-500/40 bg-purple-500/15 text-purple-200' },
  waiting: { label: 'WAITING APPROVAL', dot: 'bg-amber-400', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-200' },
  paused: { label: 'PAUSED', dot: 'bg-amber-400', cls: 'border-amber-500/35 bg-amber-500/10 text-amber-300' },
  interrupted: { label: 'CONNECTION LOST', dot: 'bg-red-500 animate-tally', cls: 'border-red-500/45 bg-red-500/15 text-red-200' },
};

const TEST_PROMPTS = [
  { label: 'John 3:16', line: 'Turn your Bibles to John three sixteen.' },
  { label: 'Baptism', line: 'When Jesus came to the Jordan River, John baptized Him.' },
  { label: 'David & Goliath', line: 'A young shepherd boy defeated a giant because he trusted in God.' },
  { label: 'Storm', line: 'The disciples were frightened when the storm came, but Jesus commanded the wind and the sea to be still.' },
  { label: 'Good Samaritan', line: 'He helped a wounded stranger when others passed by and ignored him.' },
  { label: 'Rom 8:28', line: 'Remember what Paul wrote in Romans eight twenty-eight.' },
];

export const LiveDashboard: React.FC = () => {
  const { notify } = useToast();

  // Core engines (single stable refs)
  const audioEngineRef = useRef<AudioInputEngine | null>(null);
  const sttEngineRef = useRef<SpeechRecognitionEngine | null>(null);
  if (!audioEngineRef.current) audioEngineRef.current = new AudioInputEngine();
  if (!sttEngineRef.current) sttEngineRef.current = new SpeechRecognitionEngine();

  // App data & preferences
  const [ready, setReady] = useState(false);
  const [prefs, setPrefs] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [translations, setTranslations] = useState<BibleTranslation[]>([]);
  const [themes, setThemes] = useState<ScriptureTheme[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [aiStatus, setAiStatus] = useState<AiProviderStatus | null>(null);
  const [displays, setDisplays] = useState<DesktopDisplayInfo[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Audio state
  const [devices, setDevices] = useState<AudioDeviceOption[]>([]);
  const [telemetry, setTelemetry] = useState<AudioTelemetry>({
    rms: 0,
    peak: 0,
    db: -60,
    clipping: false,
    connected: false,
    deviceLabel: '',
  });
  const [audioTesting, setAudioTesting] = useState(false);
  const [audioSourceMode, setAudioSourceMode] = useState<'device' | 'system-audio'>('device');
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [status, setStatus] = useState<DetectionStatus>('idle');
  const [engineNotice, setEngineNotice] = useState<string | null>(null);

  // Transcript & Queue
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [favorites, setFavorites] = useState<FavoriteScripture[]>(() => loadFavorites());
  const [favSearch, setFavSearch] = useState('');
  const [partialText, setPartialText] = useState('');
  const [manualUtterance, setManualUtterance] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [activeTopics, setActiveTopics] = useState<string[]>([]);
  const [pendingVoiceNav, setPendingVoiceNav] = useState<VoiceNavCommand | null>(null);
  const [processedSentencesRef] = useState(() => new Set<string>());
  const contextRef = useRef<string[]>([]);

  // Intelligent Operating Mode Auto-Return (single non-conflicting timer)
  const [modeCountdown, setModeCountdown] = useState<number | null>(null);
  const autoReturnTimerRef = useRef<number | null>(null);
  const isModalOpenRef = useRef(false);

  // Staged Preview & Live Output
  const [staged, setStaged] = useState<LiveOutputState['scripture']>(null);
  const [liveState, setLiveState] = useState<LiveOutputState>(() => getDefaultLiveOutputState());

  // Search for Scripture + Speed-Typing Abbreviations + Double-Enter Display
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBook, setSearchBook] = useState('');
  const [searchResults, setSearchResults] = useState<BibleVerse[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);
  const [enterArmedKey, setEnterArmedKey] = useState<string | null>(null);
  const leftSearchInputRef = useRef<HTMLInputElement | null>(null);

  // Bible Database readiness & Desktop package availability
  const [dbStatus, setDbStatus] = useState<BibleDbStatus>(() => getDbStatus());
  const [desktopZipAvailable, setDesktopZipAvailable] = useState(false);

  // Remote Control LAN Host State (real WebSocket relay when local server is running)
  const [showRemoteModal, setShowRemoteModal] = useState(false);
  const [remoteInfo, setRemoteInfo] = useState<RemoteHostInfo | null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteClients, setRemoteClients] = useState(0);
  const [remoteDevices, setRemoteDevices] = useState<RemoteDeviceInfo[]>([]);
  const remoteWsRef = useRef<WebSocket | null>(null);
  const cloudHostRef = useRef<CloudRemoteHost | null>(null);
  const remoteSearchResultsRef = useRef<BibleVerse[]>([]);
  const remoteSearchQueryRef = useRef<string>('');
  const [projectorStatus, setProjectorStatus] = useState<
    { message: string; level: 'ok' | 'warning' | 'error'; updatedAt: number } | undefined
  >(undefined);
  const projectorStatusRef = useRef(projectorStatus);
  projectorStatusRef.current = projectorStatus;

  // Outputs, Stage Display (isolated channel) & NDI runtime status
  const [showOutputsModal, setShowOutputsModal] = useState(false);
  const [outputsInitialTab, setOutputsInitialTab] = useState<'outputs' | 'stage'>('outputs');
  const [outputs, setOutputs] = useState<OutputScreenConfig[]>(() => loadOutputsConfig());
  const outputsRef = useRef<OutputScreenConfig[]>(outputs);
  outputsRef.current = outputs;
  const activateProjRef = useRef<() => Promise<void>>(async () => {});
  const [detectionStatuses, setDetectionStatuses] = useState<Record<string, RemoteDetectionStatus>>({});
  const detectionStatusesRef = useRef<Record<string, RemoteDetectionStatus>>(detectionStatuses);
  detectionStatusesRef.current = detectionStatuses;
  const queueSyncRef = useRef<QueueItem[]>([]);
  const activeTopicsRef = useRef<string[]>([]);
  const favoritesRef = useRef<FavoriteScripture[]>([]);
  const [stageState, setStageState] = useState<StageDisplayState>(() => loadPersistedStageState());
  const stageStateRef = useRef<StageDisplayState>(stageState);
  stageStateRef.current = stageState;
  const [ndiStatus, setNdiStatus] = useState<NdiStatusInfo | null>(null);
  const [ndiLoading, setNdiLoading] = useState(false);

  // First-launch Licence Agreement (shows actual MIT LICENSE text; remembers acceptance across restarts)
  const [showLicense, setShowLicense] = useState(false);
  const [licenseText, setLicenseText] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (window.churchflowDesktop?.getLicenseState) {
      window.churchflowDesktop
        .getLicenseState()
        .then((st) => {
          setLicenseText(st.text || '');
          if (!st.accepted) setShowLicense(true);
        })
        .catch(() => {});
    } else {
      try {
        if (localStorage.getItem(LICENSE_STORAGE_KEY) !== 'accepted') {
          setShowLicense(true);
        }
      } catch {
        // ignore storage restrictions
      }
    }
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Track recent auto-displayed passages so Automatic Mode never repeats the same scripture
  const recentAutoDisplayedRef = useRef<Map<string, number>>(new Map());

  // Modals
  const [showThemes, setShowThemes] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  isModalOpenRef.current = showThemes || showTranslations || showSettings || showRemoteModal || showOutputsModal;

  // Live instant autocomplete suggestions (zero network calls)
  const searchSuggestions = useMemo<ReferenceSuggestion[]>(
    () => (searchQuery.trim().length >= 2 ? getReferenceSuggestions(searchQuery, 8) : []),
    [searchQuery]
  );

  // Track recent displayed positions for "go to the previous passage" voice nav
  const navHistoryRef = useRef<Array<{ book: string; chapter: number; verseStart: number; verseEnd: number }>>([]);

  const isDesktop = Boolean(window.churchflowDesktop);
  const systemAudioSupported = isSystemAudioCaptureSupported();
  const activeTheme = useMemo(
    () => themes.find((t) => t.id === prefs.activeThemeId) || themes[0] || liveState.theme,
    [themes, prefs.activeThemeId, liveState.theme]
  );

  // Keep latest refs for async callbacks
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const activeThemeRef = useRef(activeTheme);
  activeThemeRef.current = activeTheme;
  const liveStateRef = useRef(liveState);
  liveStateRef.current = liveState;
  const queueRef = useRef(queue);
  queueRef.current = queue;

  const refreshAiStatus = useCallback(async () => {
    try {
      if (window.churchflowDesktop) {
        const st = await window.churchflowDesktop.getAiStatus();
        setAiStatus(st);
        const ds = await window.churchflowDesktop.getDisplays();
        setDisplays(ds);
      } else {
        const [aiRes, healthRes] = await Promise.all([
          fetch('/api/ai/status').catch(() => null),
          fetch('/api/health').catch(() => null),
        ]);
        if (aiRes && aiRes.ok) setAiStatus(await aiRes.json());
        else setAiStatus({ hasDeepgramKey: false, hasOpenAiKey: false, openAiModel: 'gpt-4o-mini', mode: 'offline-only' });
        if (healthRes && healthRes.ok) {
          const h = await healthRes.json();
          setDesktopZipAvailable(Boolean(h.desktopZipAvailable));
        } else {
          setDesktopZipAvailable(false);
        }
      }
    } catch {
      setAiStatus({ hasDeepgramKey: false, hasOpenAiKey: false, openAiModel: 'gpt-4o-mini', mode: 'offline-only' });
      setDesktopZipAvailable(false);
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!audioEngineRef.current) return;
    try {
      const list = await audioEngineRef.current.enumerateInputs();
      setDevices(list);
    } catch {
      // ignore if permission not granted yet
    }
  }, []);

  const reloadDbMeta = useCallback(async () => {
    const [tr, th, hi] = await Promise.all([listTranslations(), listThemes(), listHistory(15)]);
    setTranslations(tr);
    setThemes(th);
    setHistory(hi);
  }, []);

  // Boot offline IndexedDB, full 31,102-verse KJV, themes, preferences, and devices immediately (NO LOGIN!)
  useEffect(() => {
    let mounted = true;
    const unsubDb = subscribeDbStatus((st) => {
      if (mounted) setDbStatus(st);
    });
    (async () => {
      await initBibleDb();
      const [p, tr, th, hi] = await Promise.all([
        getPreferences(),
        listTranslations(),
        listThemes(),
        listHistory(15),
      ]);
      if (!mounted) return;
      setPrefs(p);
      setTranslations(tr);
      setThemes(th);
      setHistory(hi);
      // Recover last selected scripture into Staged Preview after refresh (ensure lazy-loaded Bible ready first)
      await ensureTranslationReady(p.defaultTranslation).catch(() => {});
      const initialGrp = await lookupScriptureGroup(
        p.defaultTranslation,
        p.navBook || 'Genesis',
        p.navChapter || 13,
        p.navVerse || 1
      );
      if (initialGrp && mounted) {
        setStaged({
          reference: initialGrp.reference,
          translation: initialGrp.translation,
          text: initialGrp.text,
          book: initialGrp.book,
          chapter: initialGrp.chapter,
          verseStart: initialGrp.verseStart,
          verseEnd: initialGrp.verseEnd,
        });
      }
      const chosenTheme = th.find((t) => t.id === p.activeThemeId) || th[0];
      const initialLive: LiveOutputState = {
        scripture: null,
        theme: chosenTheme,
        isLive: false,
        isBlanked: false,
        blankMode: 'black',
        updatedAt: Date.now(),
      };
      setLiveState(initialLive);
      publishLiveOutput(initialLive);
      setReady(true);
      refreshDevices();
      refreshAiStatus();
    })();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      mounted = false;
      unsubDb();
      if (autoReturnTimerRef.current !== null) {
        window.clearInterval(autoReturnTimerRef.current);
        autoReturnTimerRef.current = null;
      }
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      sttEngineRef.current?.stop();
      audioEngineRef.current?.stop();
    };
  }, [refreshDevices, refreshAiStatus]);

  // Fast manual Bible search (debounced slightly so typing feels instant)
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const t = window.setTimeout(() => {
      searchBibleVerses(prefs.defaultTranslation, searchQuery, searchBook || undefined, 24).then((res) => {
        if (active) setSearchResults(res);
      });
    }, 60);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [ready, prefs.defaultTranslation, searchQuery, searchBook, translations]);

  const updatePrefs = useCallback(async (patch: Partial<AppPreferences>) => {
    const optimistic: AppPreferences = { ...prefsRef.current, ...patch };
    prefsRef.current = optimistic;
    setPrefs(optimistic);
    const saved = await savePreferences(patch);
    // Preserve latest synchronous in-memory mode if a newer update occurred while writing
    setPrefs((cur) => ({ ...saved, operatorMode: prefsRef.current.operatorMode, navBook: cur.navBook, navChapter: cur.navChapter, navVerse: cur.navVerse }));
  }, []);

  // Single non-conflicting auto-return timer (Assisted -> Automatic after configured inactivity)
  const clearAutoReturnTimer = useCallback(() => {
    if (autoReturnTimerRef.current !== null) {
      window.clearInterval(autoReturnTimerRef.current);
      autoReturnTimerRef.current = null;
    }
    setModeCountdown(null);
  }, []);

  const triggerManualActivity = useCallback(() => {
    // Never hijack an operator who explicitly chose Manual Mode
    if (prefsRef.current.operatorMode === 'manual') return;
    // Cancel any existing countdown so only ONE timer ever runs
    if (autoReturnTimerRef.current !== null) {
      window.clearInterval(autoReturnTimerRef.current);
      autoReturnTimerRef.current = null;
    }
    // Switch immediately into Assisted Mode without altering displayed scripture
    if (prefsRef.current.operatorMode !== 'assisted') {
      prefsRef.current = { ...prefsRef.current, operatorMode: 'assisted' };
      setPrefs((prev) => ({ ...prev, operatorMode: 'assisted' }));
      savePreferences({ operatorMode: 'assisted' }).catch(() => {});
    }
    // Start inactivity countdown back to Automatic Mode if enabled
    const enabled = prefsRef.current.autoReturnEnabled !== false;
    const delaySec = Math.max(5, Math.min(600, Math.round(prefsRef.current.autoReturnSeconds || 10)));
    if (!enabled) {
      setModeCountdown(null);
      return;
    }
    let remaining = delaySec;
    setModeCountdown(remaining);
    autoReturnTimerRef.current = window.setInterval(() => {
      // Never auto-switch modes while operator is actively editing/selecting inside a modal
      if (isModalOpenRef.current) return;
      remaining -= 1;
      if (remaining <= 0) {
        if (autoReturnTimerRef.current !== null) {
          window.clearInterval(autoReturnTimerRef.current);
          autoReturnTimerRef.current = null;
        }
        setModeCountdown(null);
        prefsRef.current = { ...prefsRef.current, operatorMode: 'automatic' };
        setPrefs((prev) => ({ ...prev, operatorMode: 'automatic' }));
        savePreferences({ operatorMode: 'automatic' }).catch(() => {});
      } else {
        setModeCountdown(remaining);
      }
    }, 1000);
  }, []);

  const pushLiveScripture = useCallback(
    async (
      scripture: LiveOutputState['scripture'],
      opts?: { blanked?: boolean; live?: boolean; projectionOn?: boolean; screenOn?: boolean; themeOverride?: ScriptureTheme }
    ) => {
      const prev = liveStateRef.current.scripture;
      if (
        scripture &&
        prev &&
        (prev.book !== scripture.book || prev.chapter !== scripture.chapter || prev.verseStart !== scripture.verseStart)
      ) {
        navHistoryRef.current = [
          ...navHistoryRef.current.slice(-14),
          { book: prev.book, chapter: prev.chapter, verseStart: prev.verseStart, verseEnd: prev.verseEnd },
        ];
      }
      const nextProjOn = opts?.projectionOn ?? opts?.live ?? Boolean(scripture);
      const nextScreenOn = opts?.screenOn ?? (opts?.blanked !== undefined ? !opts.blanked : liveStateRef.current.screenOn ?? !liveStateRef.current.isBlanked);
      const next: LiveOutputState = {
        scripture,
        theme: opts?.themeOverride || activeThemeRef.current,
        isLive: nextProjOn,
        isBlanked: !nextScreenOn,
        projectionOn: nextProjOn,
        screenOn: nextScreenOn,
        blankMode: 'black',
        updatedAt: Date.now(),
      };
      setLiveState(next);
      publishLiveOutput(next);
      if (scripture && nextProjOn && nextScreenOn) {
        await recordHistory({
          reference: scripture.reference,
          translation: scripture.translation,
          text: scripture.text,
        });
        setHistory(await listHistory(15));
      }
    },
    []
  );

  // Separate Voice-Controlled Bible Navigation Executor (validates against real local Bible DB)
  const executeVoiceNavCommand = useCallback(
    async (cmd: VoiceNavCommand, rawOriginalText?: string) => {
      const code = prefsRef.current.defaultTranslation;
      const diagRaw = rawOriginalText || cmd.spokenText;
      const diagCorr = correctBibleTranscript(diagRaw).corrected;
      await ensureTranslationReady(code).catch(() => {});
      const cur = liveStateRef.current.scripture || staged || {
        translation: code,
        book: prefsRef.current.navBook || 'Genesis',
        chapter: prefsRef.current.navChapter || 13,
        verseStart: prefsRef.current.navVerse || 1,
        verseEnd: prefsRef.current.navVerse || 1,
      };

      let grp: ScriptureGroup | null = null;
      if (cmd.action === 'projection-on' || cmd.action === 'screen-on' || cmd.action === 'display-current') {
        const target = cmd.action === 'display-current'
          ? (staged || liveStateRef.current.scripture)
          : (liveStateRef.current.scripture || staged);
        await pushLiveScripture(target, { projectionOn: true, screenOn: true, live: true, blanked: false });
        if (window.churchflowDesktop?.openOutput && cmd.action !== 'screen-on') {
          await activateProjRef.current();
        }
        setPendingVoiceNav(null);
        recordDiagnostic({
          originalTranscript: diagRaw,
          correctedTranscript: diagCorr,
          detectedCommand: cmd.action,
          detectedReference: target?.reference,
          confidence: cmd.confidence,
          outcome: 'executed',
        });
        notify(`Voice command: ${cmd.reason}`, 'success');
        return;
      }
      if (cmd.action === 'projection-off' || cmd.action === 'screen-off') {
        await pushLiveScripture(liveStateRef.current.scripture, { projectionOn: cmd.action === 'projection-off' ? false : liveStateRef.current.projectionOn, screenOn: false, blanked: true });
        setPendingVoiceNav(null);
        recordDiagnostic({
          originalTranscript: diagRaw,
          correctedTranscript: diagCorr,
          detectedCommand: cmd.action,
          confidence: cmd.confidence,
          outcome: 'executed',
        });
        notify(`Voice command: ${cmd.reason}`, 'info');
        return;
      }
      if (cmd.action === 'switch-translation' && cmd.translationCode) {
        const targetCode = cmd.translationCode.toUpperCase();
        const targetName = cmd.translationName || getTranslationDisplayName(targetCode);
        const installedList = await listTranslations();
        const found = installedList.find((t) => t.code.toUpperCase() === targetCode);
        if (!found) {
          const msg = `${targetCode} (${targetName}) is not installed locally. Import an authorized copy in Translations to use it.`;
          setPendingVoiceNav(null);
          recordDiagnostic({
            originalTranscript: diagRaw,
            correctedTranscript: diagCorr,
            detectedCommand: cmd.action,
            confidence: cmd.confidence,
            outcome: 'error',
            error: msg,
          });
          notify(msg, 'info');
          return;
        }
        try {
          await ensureTranslationReady(found.code);
          await reloadDbMeta();
          await updatePrefs({ defaultTranslation: found.code });
          // Preserve current book, chapter, and verse across translation switch!
          const posGrp = await lookupScriptureGroup(
            found.code,
            cur.book,
            cur.chapter,
            cur.verseStart,
            cur.verseEnd
          );
          if (posGrp) {
            const scr = {
              reference: posGrp.reference,
              translation: posGrp.translation,
              text: posGrp.text,
              book: posGrp.book,
              chapter: posGrp.chapter,
              verseStart: posGrp.verseStart,
              verseEnd: posGrp.verseEnd,
            };
            setStaged(scr);
            if (liveStateRef.current.isLive || liveStateRef.current.projectionOn) {
              await pushLiveScripture(scr, {
                projectionOn: liveStateRef.current.projectionOn ?? true,
                screenOn: liveStateRef.current.screenOn ?? true,
              });
            }
          }
          setPendingVoiceNav(null);
          recordDiagnostic({
            originalTranscript: diagRaw,
            correctedTranscript: diagCorr,
            detectedCommand: cmd.action,
            detectedReference: posGrp?.reference,
            confidence: cmd.confidence,
            outcome: 'executed',
          });
          notify(`Switched Bible translation to ${found.code} (${found.name}).`, 'success');
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : `Could not load ${found.code}`;
          setPendingVoiceNav(null);
          recordDiagnostic({
            originalTranscript: diagRaw,
            correctedTranscript: diagCorr,
            detectedCommand: cmd.action,
            confidence: cmd.confidence,
            outcome: 'error',
            error: errMsg,
          });
          notify(errMsg, 'error');
        }
        return;
      }
      if (cmd.action === 'goto-reference' && cmd.reference) {
        grp = await lookupScriptureGroup(
          code,
          cmd.reference.book,
          cmd.reference.chapter,
          cmd.reference.verseStart,
          cmd.reference.verseEnd
        );
      } else if (cmd.action === 'prev-passage') {
        const last = navHistoryRef.current.pop();
        if (last) {
          grp = await lookupScriptureGroup(code, last.book, last.chapter, last.verseStart, last.verseEnd);
        }
      } else if (
        cmd.action === 'next-verse' ||
        cmd.action === 'prev-verse' ||
        cmd.action === 'next-slide' ||
        cmd.action === 'prev-slide' ||
        cmd.action === 'next-chapter' ||
        cmd.action === 'prev-chapter'
      ) {
        const mappedOp =
          cmd.action === 'next-slide'
            ? 'next-verse'
            : cmd.action === 'prev-slide'
              ? 'prev-verse'
              : cmd.action;
        grp = await stepScripturePosition(
          code,
          cur.book,
          cur.chapter,
          cur.verseStart,
          cur.verseEnd,
          mappedOp
        );
      }

      if (!grp) {
        notify(`Voice navigation could not resolve a valid verse for "${cmd.spokenText}".`, 'info');
        setPendingVoiceNav(null);
        return;
      }

      const scr = {
        reference: grp.reference,
        translation: grp.translation,
        text: grp.text,
        book: grp.book,
        chapter: grp.chapter,
        verseStart: grp.verseStart,
        verseEnd: grp.verseEnd,
      };
      setStaged(scr);
      updatePrefs({ navBook: grp.book, navChapter: grp.chapter, navVerse: grp.verseStart });
      const item: QueueItem = {
        id: `q-${grp.translation}-${grp.reference}`.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        reference: grp.reference,
        book: grp.book,
        chapter: grp.chapter,
        verseStart: grp.verseStart,
        verseEnd: grp.verseEnd,
        verseSpec: grp.verseSpec,
        translation: grp.translation,
        text: grp.text,
        detectionType: 'exact_reference',
        confidence: cmd.confidence,
        reason: cmd.reason,
        detectedAt: new Date().toISOString(),
        sourceSentence: cmd.spokenText,
        locked: false,
      };
      setQueue((prev) => (prev.some((q) => q.id === item.id) ? prev : [item, ...prev].slice(0, 40)));
      await pushLiveScripture(scr);
      setPendingVoiceNav(null);
      setStatus('detected');
      recordDiagnostic({
        originalTranscript: diagRaw,
        correctedTranscript: diagCorr,
        detectedCommand: cmd.action,
        detectedReference: grp.reference,
        confidence: cmd.confidence,
        outcome: 'executed',
      });
      notify(`Voice nav: ${grp.reference}`, 'success');
    },
    [notify, pushLiveScripture, reloadDbMeta, staged, updatePrefs]
  );

  const handleToggleFavorite = useCallback(
    (entry: {
      reference: string;
      book: string;
      chapter: number;
      verseStart: number;
      verseEnd: number;
      translation: string;
      text: string;
    }) => {
      setFavorites((prev) => {
        const res = toggleFavorite(prev, entry);
        notify(
          res.added ? `Saved ${entry.reference} (${entry.translation}) to Favourites.` : `Removed ${entry.reference} from Favourites.`,
          res.added ? 'success' : 'info'
        );
        return res.items;
      });
    },
    [notify]
  );

  // Process a finalized spoken sentence through (1) Voice Navigation pipeline, then (2) Reference + Semantic Detection
  const processUtterance = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const normKey = text.toLowerCase();
      if (processedSentencesRef.has(normKey)) {
        if (contextRef.current[contextRef.current.length - 1]?.toLowerCase() === normKey) return;
      }
      processedSentencesRef.add(normKey);

      const segId = `seg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const speechCorr = correctBibleTranscript(text);
      const displayText = speechCorr.corrected;

      // Pipeline 1: Dedicated Voice-Controlled Bible Navigation (runs independently of semantic AI)
      const voiceCmd = detectVoiceNavCommand(text);
      if (voiceCmd) {
        setSegments((prev) => [
          ...prev.slice(-24),
          {
            id: segId,
            text: displayText,
            rawText: speechCorr.changes.length > 0 ? text : undefined,
            corrections: speechCorr.changes.length > 0 ? speechCorr.changes : undefined,
            isFinal: true,
            timestamp,
            highlights: [{ start: 0, end: displayText.length, label: voiceCmd.reason, detectionType: 'exact_reference' }],
          },
        ]);
        contextRef.current = [...contextRef.current.slice(-7), displayText];
        // Manual Mode: never execute or force voice navigation over operator control
        if (prefsRef.current.operatorMode === 'manual') {
          recordDiagnostic({
            originalTranscript: text,
            correctedTranscript: displayText,
            detectedCommand: voiceCmd.action,
            confidence: voiceCmd.confidence,
            outcome: 'rejected',
            error: 'Manual Mode active',
          });
          setStatus(isListening ? 'listening' : 'idle');
          return;
        }
        // Ambiguous commands ALWAYS ask operator confirmation — even in Automatic Mode!
        if (prefsRef.current.operatorMode === 'automatic' && !voiceCmd.ambiguous) {
          await executeVoiceNavCommand(voiceCmd, text);
        } else {
          setPendingVoiceNav(voiceCmd);
          recordDiagnostic({
            originalTranscript: text,
            correctedTranscript: displayText,
            detectedCommand: voiceCmd.action,
            confidence: voiceCmd.confidence,
            outcome: 'suggested',
          });
          setStatus('waiting');
          notify(
            voiceCmd.ambiguous
              ? `Please confirm voice command: "${displayText}"`
              : `Voice command ready for approval: "${displayText}"`,
            'info'
          );
        }
        return;
      }

      // Pipeline 2: Reference Detection + Context-Aware Semantic Bible Search
      setStatus('searching');
      const result = await analyzeTranscriptUtterance({
        sentence: text,
        recentContext: contextRef.current,
        translationCode: prefsRef.current.defaultTranslation,
        enableExternalAi: Boolean(aiStatus?.hasOpenAiKey && navigator.onLine),
      });

      if (result.activeTopics.length > 0) setActiveTopics(result.activeTopics);

      contextRef.current = [...contextRef.current.slice(-7), displayText];
      setSegments((prev) => [
        ...prev.slice(-24),
        {
          id: segId,
          text: displayText,
          rawText: result.corrections.length > 0 ? text : undefined,
          corrections: result.corrections.length > 0 ? result.corrections : undefined,
          isFinal: true,
          timestamp,
          highlights: result.highlights,
        },
      ]);

      recordDiagnostic({
        originalTranscript: text,
        correctedTranscript: displayText,
        detectedReference: result.items[0]?.reference,
        confidence: result.items[0]?.confidence,
        outcome: result.items.length > 0 ? 'suggested' : 'info',
      });

      if (result.items.length === 0) {
        setStatus(isListening ? 'listening' : 'idle');
        return;
      }

      // Deduplicate against current queue (prevent duplicate suggestions)
      const existingKeys = new Set(queueRef.current.map((q) => `${q.translation}::${q.reference}`.toLowerCase()));
      const freshItems = result.items.filter((i) => !existingKeys.has(`${i.translation}::${i.reference}`.toLowerCase()));

      if (freshItems.length > 0) {
        setQueue((prev) => [...freshItems, ...prev].slice(0, 40));
        setStaged((cur) => cur || {
          reference: freshItems[0].reference,
          translation: freshItems[0].translation,
          text: freshItems[0].text,
          book: freshItems[0].book,
          chapter: freshItems[0].chapter,
          verseStart: freshItems[0].verseStart,
          verseEnd: freshItems[0].verseEnd,
        });
      }

      // Automatic Mode: auto-display high-confidence Exact References AND high-confidence Bible Stories,
      // while avoiding weak/uncertain matches, locked items, or repeated auto-display of the same passage.
      const top = result.items[0];
      const hasLocked = queueRef.current.some((q) => q.locked);
      const topKey = `${top.translation}::${top.reference}`.toLowerCase();
      const lastAutoTs = recentAutoDisplayedRef.current.get(topKey) || 0;
      const isLiveSame =
        liveStateRef.current.scripture?.reference.toLowerCase() === top.reference.toLowerCase() &&
        liveStateRef.current.scripture?.translation.toLowerCase() === top.translation.toLowerCase();
      const qualifiesAuto =
        (top.detectionType === 'exact_reference' && top.confidence >= prefsRef.current.autoDisplayThreshold) ||
        (top.detectionType === 'bible_story' && top.confidence >= Math.max(88, prefsRef.current.autoDisplayThreshold));

      if (
        prefsRef.current.operatorMode === 'automatic' &&
        qualifiesAuto &&
        !hasLocked &&
        !isLiveSame &&
        Date.now() - lastAutoTs > 45_000
      ) {
        recentAutoDisplayedRef.current.set(topKey, Date.now());
        await pushLiveScripture({
          reference: top.reference,
          translation: top.translation,
          text: top.text,
          book: top.book,
          chapter: top.chapter,
          verseStart: top.verseStart,
          verseEnd: top.verseEnd,
        });
        setStatus('detected');
        notify(`Auto-displayed ${top.reference} (${top.confidence}%)`, 'success');
      } else {
        setStatus('waiting');
      }
    },
    [aiStatus?.hasOpenAiKey, executeVoiceNavCommand, isListening, notify, processedSentencesRef, pushLiveScripture]
  );

  // Start real-time audio + STT pipeline
  const handleStartListening = async (overrideMode?: 'device' | 'system-audio') => {
    setEngineNotice(null);
    const mode = overrideMode || audioSourceMode;
    try {
      // In manual mode, user tests utterances without mic permission if desired
      if (prefs.speechProvider === 'manual' && mode === 'device') {
        setIsListening(true);
        setIsPaused(false);
        setStatus('listening');
        notify('Manual test mode active — type or click a sample spoken phrase below.', 'info');
        return;
      }

      const { deviceLabel } = await audioEngineRef.current!.start(
        {
          deviceId: prefs.selectedDeviceId,
          sourceMode: mode,
          echoCancellation: prefs.echoCancellation,
          noiseSuppression: prefs.noiseSuppression,
          autoGainControl: prefs.autoGainControl,
          monitorEnabled: prefs.monitorEnabled,
        },
        {
          onTelemetry: (t) => setTelemetry(t),
          onInterrupted: (reason) => {
            setStatus('interrupted');
            setEngineNotice(reason);
          },
        }
      );
      await refreshDevices();
      setIsListening(true);
      setIsPaused(false);
      setStatus('listening');

      // Start Speech Recognition provider
      await sttEngineRef.current!.start(prefs.speechProvider, audioEngineRef.current!.getStream(), {
        onPartial: (p) => {
          setPartialText(p);
          if (p) setStatus('transcribing');
        },
        onFinal: (finalChunk) => {
          setPartialText('');
          processUtterance(finalChunk);
        },
        onError: (msg) => {
          setEngineNotice(msg);
          notify(msg, 'error');
        },
        onStatus: (st) => {
          if (st === 'active') setStatus('listening');
          else if (st === 'reconnecting') setStatus('interrupted');
        },
      });
      notify(`Listening via ${deviceLabel}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start audio input.';
      setEngineNotice(msg);
      setStatus('interrupted');
      notify(msg, 'error');
    }
  };

  const handlePauseToggle = () => {
    if (!isListening) return;
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    sttEngineRef.current?.setPaused(nextPaused);
    setStatus(nextPaused ? 'paused' : 'listening');
  };

  const handleStopListening = () => {
    sttEngineRef.current?.stop();
    audioEngineRef.current?.stop();
    setIsListening(false);
    setIsPaused(false);
    setPartialText('');
    setStatus('idle');
    setEngineNotice(null);
  };

  const handleAudioTest = async () => {
    if (!telemetry.connected) {
      notify('Click Start Listening first to capture input levels and run the 2.5s signal test.', 'info');
      return;
    }
    setAudioTesting(true);
    try {
      const res = await audioEngineRef.current!.runAudioTest(2500);
      notify(
        res.signalDetected
          ? `Audio test passed — peak level ${res.peakDb} dBFS`
          : `Low/no signal detected (${res.peakDb} dBFS). Check mic mute or USB mixer gain.`,
        res.signalDetected ? 'success' : 'error'
      );
    } finally {
      setAudioTesting(false);
    }
  };

  const handleAddVerseToQueue = async (v: BibleVerse, displayNow = false) => {
    triggerManualActivity();
    const grp = await lookupScriptureGroup(v.translation, v.book, v.chapter, v.verse, v.verse);
    if (!grp) return;
    const item: QueueItem = {
      id: `q-${grp.translation}-${grp.reference}`.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      reference: grp.reference,
      book: grp.book,
      chapter: grp.chapter,
      verseStart: grp.verseStart,
      verseEnd: grp.verseEnd,
      verseSpec: grp.verseSpec,
      translation: grp.translation,
      text: grp.text,
      detectionType: 'exact_reference',
      confidence: 100,
      reason: 'Manually added by operator',
      detectedAt: new Date().toISOString(),
      locked: false,
    };
    setQueue((prev) => {
      if (prev.some((q) => q.id === item.id)) return prev;
      return [item, ...prev];
    });
    const scr = {
      reference: item.reference,
      translation: item.translation,
      text: item.text,
      book: item.book,
      chapter: item.chapter,
      verseStart: item.verseStart,
      verseEnd: item.verseEnd,
    };
    setStaged(scr);
    if (displayNow) {
      await pushLiveScripture(scr);
      notify(`Displayed ${item.reference}`, 'success');
    } else {
      notify(`Queued ${item.reference}`, 'success');
    }
  };

  const handleStepVerse = useCallback(
    async (delta: -1 | 1, kind: 'verse' | 'chapter' = 'verse', alsoUpdateLive = true) => {
      triggerManualActivity();
      const current = staged || liveStateRef.current.scripture || {
        translation: prefsRef.current.defaultTranslation,
        book: prefsRef.current.navBook || 'Genesis',
        chapter: prefsRef.current.navChapter || 13,
        verseStart: prefsRef.current.navVerse || 1,
        verseEnd: prefsRef.current.navVerse || 1,
      };
      const op =
        kind === 'chapter'
          ? delta === 1
            ? 'next-chapter'
            : 'prev-chapter'
          : delta === 1
            ? 'next-verse'
            : 'prev-verse';
      const grp = await stepScripturePosition(
        current.translation,
        current.book,
        current.chapter,
        current.verseStart,
        current.verseEnd,
        op
      );
      if (!grp) {
        notify(
          delta === 1
            ? `Reached the end of ${current.translation}.`
            : `Already at the start of ${current.translation}.`,
          'info'
        );
        return;
      }
      const nextScr = {
        reference: grp.reference,
        translation: grp.translation,
        text: grp.text,
        book: grp.book,
        chapter: grp.chapter,
        verseStart: grp.verseStart,
        verseEnd: grp.verseEnd,
      };
      setStaged(nextScr);
      await updatePrefs({
        navBook: grp.book,
        navChapter: grp.chapter,
        navVerse: grp.verseStart,
      });
      const projOn = liveStateRef.current.projectionOn ?? liveStateRef.current.isLive;
      if (alsoUpdateLive && projOn) {
        await pushLiveScripture(nextScr, {
          projectionOn: true,
          screenOn: liveStateRef.current.screenOn ?? !liveStateRef.current.isBlanked,
        });
      }
    },
    [notify, pushLiveScripture, staged, triggerManualActivity, updatePrefs]
  );

  const handleQueueScriptureGroup = async (grp: ScriptureGroup, displayNow = false) => {
    triggerManualActivity();
    const item: QueueItem = {
      id: `q-${grp.translation}-${grp.reference}`.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      reference: grp.reference,
      book: grp.book,
      chapter: grp.chapter,
      verseStart: grp.verseStart,
      verseEnd: grp.verseEnd,
      verseSpec: grp.verseSpec,
      translation: grp.translation,
      text: grp.text,
      detectionType: 'exact_reference',
      confidence: 100,
      reason: 'Selected via Manual Bible Navigation',
      detectedAt: new Date().toISOString(),
      locked: false,
    };
    setQueue((prev) => (prev.some((q) => q.id === item.id) ? prev : [item, ...prev]));
    const scr = {
      reference: grp.reference,
      translation: grp.translation,
      text: grp.text,
      book: grp.book,
      chapter: grp.chapter,
      verseStart: grp.verseStart,
      verseEnd: grp.verseEnd,
    };
    setStaged(scr);
    if (displayNow) {
      await pushLiveScripture(scr, {
        projectionOn: true,
        screenOn: liveStateRef.current.screenOn ?? true,
      });
      notify(`Displayed ${grp.reference}`, 'success');
    } else {
      notify(`Added ${grp.reference} to Scripture Queue`, 'success');
    }
  };

  // Double-Enter workflow: 1st Enter selects/previews without overwriting live projector;
  // 2nd consecutive Enter on the same resolved scripture sends it to the projector immediately!
  const handleSelectSearchSuggestion = async (sug: ReferenceSuggestion, displayNow = false) => {
    triggerManualActivity();
    if (sug.kind === 'book') {
      setSearchQuery(`${sug.book} `);
      setEnterArmedKey(null);
      setShowSuggestions(true);
      leftSearchInputRef.current?.focus();
      return;
    }
    const code = prefsRef.current.defaultTranslation;
    await ensureTranslationReady(code).catch(() => {});
    const grp = await lookupScriptureGroup(code, sug.book, sug.chapter, sug.verseStart, sug.verseEnd);
    if (!grp) {
      notify(`${sug.label} is not available in ${code}.`, 'error');
      return;
    }
    const key = `${grp.translation}|${grp.book}|${grp.chapter}|${grp.verseStart}|${grp.verseEnd}`;
    const shouldDisplay = displayNow || enterArmedKey === key;
    const scr = {
      reference: grp.reference,
      translation: grp.translation,
      text: grp.text,
      book: grp.book,
      chapter: grp.chapter,
      verseStart: grp.verseStart,
      verseEnd: grp.verseEnd,
    };
    setSearchQuery(sug.label);
    setShowSuggestions(false);
    setStaged(scr);
    await updatePrefs({ navBook: grp.book, navChapter: grp.chapter, navVerse: grp.verseStart });
    if (shouldDisplay) {
      await pushLiveScripture(scr, {
        projectionOn: true,
        screenOn: liveStateRef.current.screenOn ?? true,
      });
      setEnterArmedKey(null);
      notify(`Displayed ${grp.reference} (${grp.translation})`, 'success');
    } else {
      setEnterArmedKey(key);
      notify(`Selected ${grp.reference} — press Enter again to display on projector.`, 'info');
    }
    leftSearchInputRef.current?.focus();
  };

  // Global keyboard arrow navigation (ArrowRight = Next Verse, ArrowLeft = Previous Verse)
  // Strictly ignored while typing inside inputs/textareas/selects/contentEditable or open modals.
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (isModalOpenRef.current || e.altKey || e.ctrlKey || e.metaKey) return;
      const tgt = e.target as HTMLElement | null;
      const tag = tgt?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tgt?.isContentEditable) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepVerse(1, 'verse', true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepVerse(-1, 'verse', true);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [handleStepVerse]);

  // Sync isolated Stage Display channel (churchflow-stage-v1) whenever scripture, queue, notes, timer, or layout changes
  const updateStageState = useCallback((next: StageDisplayState) => {
    setStageState(next);
    stageStateRef.current = next;
    publishStageState(next);
  }, []);

  useEffect(() => {
    const nextUpcoming =
      queue.length > 0
        ? { reference: queue[0].reference, translation: queue[0].translation, text: queue[0].text }
        : null;
    const merged: StageDisplayState = {
      ...stageStateRef.current,
      currentScripture: liveState.scripture,
      upcomingScripture: nextUpcoming,
      updatedAt: Date.now(),
    };
    setStageState(merged);
    stageStateRef.current = merged;
    publishStageState(merged);
  }, [liveState.scripture, queue]);

  // Real NDI runtime probe (never fakes NDI availability)
  const fetchNdiStatus = useCallback(async () => {
    setNdiLoading(true);
    try {
      const r = await fetch('/api/outputs/ndi/status');
      if (!r.ok) throw new Error('ndi-probe-unavailable');
      setNdiStatus((await r.json()) as NdiStatusInfo);
    } catch {
      setNdiStatus({
        status: 'not-configured',
        available: false,
        sdkDetected: false,
        nodeAddonInstalled: false,
        ffmpegNdiSupported: false,
        summary: 'NDI runtime status requires the local ChurchFlow AI server. No fake stream is active.',
        installSteps: [
          'Install NDI 6 Tools / Runtime from https://ndi.video/tools/ on your presentation laptop.',
          'Install the Node.js native binding (`npm install grandiose`) inside the ChurchFlow AI desktop/server folder.',
          'Restart ChurchFlow AI. Normal projector, browser, and Stage outputs work without NDI.',
        ],
      });
    } finally {
      setNdiLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNdiStatus();
  }, [fetchNdiStatus]);

  // Keep refs fresh for live remote AI detection sync & subscribe to multi-output changes + display hot-plug
  queueSyncRef.current = queue;
  activeTopicsRef.current = activeTopics;
  favoritesRef.current = favorites;

  useEffect(() => {
    const unsubOut = subscribeOutputsConfig((list) => setOutputs(list));
    const unsubDisp = window.churchflowDesktop?.onDisplaysChanged
      ? window.churchflowDesktop.onDisplaysChanged((list) => setDisplays(list))
      : () => {};
    return () => {
      unsubOut();
      unsubDisp();
    };
  }, []);

  const handleUpdateOutputs = useCallback((next: OutputScreenConfig[]) => {
    setOutputs(next);
    saveOutputsConfig(next);
  }, []);

  const handleOpenOutput = useCallback(
    async (cfg: OutputScreenConfig) => {
      const isStage = cfg.mode === 'stage' || cfg.type === 'stage';
      if (window.churchflowDesktop?.openOutput) {
        await window.churchflowDesktop.openOutput({
          outputId: cfg.id,
          displayId: cfg.displayId,
          route: isStage ? 'stage' : 'output',
          fullscreen: cfg.fullscreen,
          alwaysOnTop: cfg.alwaysOnTop,
          name: `ChurchFlow AI — ${cfg.name}`,
        });
        notify(`Opened ${cfg.name} (${cfg.fullscreen ? 'Fullscreen' : 'Windowed'}).`, 'success');
        return;
      }
      const base = `${window.location.origin}${window.location.pathname}`;
      const targetUrl = isStage
        ? `${base}#/stage`
        : `${base}#/output?outputId=${encodeURIComponent(cfg.id)}`;
      const win = window.open(
        targetUrl,
        `churchflow_out_${cfg.id}`,
        'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
      );
      if (!win) notify('Popup blocked by browser. Use Copy URL on the output card.', 'info');
      else win.focus();
    },
    [notify]
  );

  const handleCloseOutput = useCallback((outputId: string) => {
    if (window.churchflowDesktop?.closeOutput) {
      window.churchflowDesktop.closeOutput(outputId).catch(() => {});
    }
  }, []);

  // Automatically open/focus all enabled congregation outputs when Projection ON is activated
  const activateProjectionOutputs = useCallback(async () => {
    const enabledProj = outputsRef.current.filter(
      (o) => o.enabled && o.mode !== 'stage' && o.type !== 'stage' && o.type !== 'ndi'
    );
    if (window.churchflowDesktop?.openOutput) {
      for (const cfg of enabledProj) {
        await window.churchflowDesktop.openOutput({
          outputId: cfg.id,
          displayId: cfg.displayId,
          route: 'output',
          fullscreen: cfg.fullscreen,
          alwaysOnTop: cfg.alwaysOnTop,
          name: `ChurchFlow AI — ${cfg.name}`,
        });
      }
    } else if (enabledProj[0]) {
      const base = `${window.location.origin}${window.location.pathname}`;
      const targetUrl = `${base}#/output?outputId=${encodeURIComponent(enabledProj[0].id)}`;
      const win = window.open(
        targetUrl,
        `churchflow_out_${enabledProj[0].id}`,
        'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
      );
      if (win) win.focus();
    }
  }, []);
  activateProjRef.current = activateProjectionOutputs;

  // Helper to broadcast fresh host state to all paired phone/iPad remotes (local LAN WS + Cloud P2P WebRTC)
  const buildRemoteSyncSnapshot = useCallback(() => {
    const projOn = liveStateRef.current.projectionOn ?? liveStateRef.current.isLive;
    const scrOn = liveStateRef.current.screenOn ?? !liveStateRef.current.isBlanked;
    const activeTopic = activeTopicsRef.current[0] || undefined;
    const aiDetections: RemoteDetectionItem[] = queueSyncRef.current
      .filter((q) => q.reason !== 'Selected via Manual Bible Navigation')
      .slice(0, 12)
      .map((q) => {
        const isDisp =
          projOn && liveStateRef.current.scripture?.reference === q.reference && liveStateRef.current.scripture?.translation === q.translation;
        const explicitStatus = detectionStatusesRef.current[q.id];
        return {
          id: q.id,
          reference: q.reference,
          book: q.book,
          chapter: q.chapter,
          verseStart: q.verseStart,
          verseEnd: q.verseEnd,
          translation: q.translation,
          text: q.text,
          detectionType: q.detectionType,
          confidence: q.confidence,
          reason: q.reason,
          status: isDisp ? 'displayed' : explicitStatus || 'pending',
          storyOrTopic: q.detectionType === 'bible_story' ? activeTopic || q.reason.split('—')[0]?.trim() : activeTopic,
          detectedAt: q.detectedAt,
        };
      });
    return {
      translation: prefsRef.current.defaultTranslation,
      selected: staged,
      displayed: liveStateRef.current.scripture,
      projectionOn: projOn,
      screenOn: scrOn,
      books: BIBLE_BOOKS.map((b) => b.name),
      searchQuery: remoteSearchQueryRef.current,
      searchResults: remoteSearchResultsRef.current.slice(0, 12),
      stageNotes: stageStateRef.current.notes.slice(0, 12),
      aiDetections,
      activeTopic,
      operatorMode: prefsRef.current.operatorMode,
      favorites: favoritesRef.current.map((f) => f.id),
      projectorStatus: projectorStatusRef.current,
      updatedAt: Date.now(),
    };
  }, [staged]);

  const buildRemoteSyncSnapshotRef = useRef(buildRemoteSyncSnapshot);
  buildRemoteSyncSnapshotRef.current = buildRemoteSyncSnapshot;

  const ensureCloudHost = useCallback(() => {
    if (!cloudHostRef.current) {
      cloudHostRef.current = new CloudRemoteHost({
        onCommand: (cmd) => {
          execRemoteRef.current?.(cmd);
        },
        onStatusChange: (info) => {
          setRemoteInfo(info);
          setRemoteClients(info.connectedClients || 0);
          setRemoteDevices(info.devices || []);
        },
        getSnapshot: () => buildRemoteSyncSnapshotRef.current(),
      });
    }
    return cloudHostRef.current;
  }, []);

  useEffect(() => {
    return () => {
      cloudHostRef.current?.destroy();
      cloudHostRef.current = null;
    };
  }, []);

  const pushRemoteSyncSnapshot = useCallback(() => {
    const snap = buildRemoteSyncSnapshot();
    const ws = remoteWsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'sync-state', state: snap }));
    }
    cloudHostRef.current?.broadcastState(snap);
  }, [buildRemoteSyncSnapshot]);

  // Load real LAN remote info when app boots; automatically fall back to Cloud P2P WebRTC on static Vercel hosting
  const fetchRemoteInfo = useCallback(async () => {
    setRemoteLoading(true);
    try {
      const r = await fetch('/api/remote/info');
      if (!r.ok) throw new Error('no-local-host');
      const ct = r.headers.get('content-type') || '';
      if (!ct.includes('application/json')) throw new Error('no-local-host');
      const data = (await r.json()) as RemoteHostInfo;
      if (!data.hostSupported) throw new Error('cloud-static');
      setRemoteInfo({ ...data, mode: 'local-lan' });
      setRemoteClients(data.connectedClients || 0);
      setRemoteDevices(data.devices || []);
    } catch {
      const host = ensureCloudHost();
      const info = host.getInfo();
      setRemoteInfo(info);
      setRemoteClients(info.connectedClients || 0);
      setRemoteDevices(info.devices || []);
    } finally {
      setRemoteLoading(false);
    }
  }, [ensureCloudHost]);

  useEffect(() => {
    fetchRemoteInfo();
  }, [fetchRemoteInfo]);

  const handleRemoteToggle = useCallback(
    async (payload: {
      enabled?: boolean;
      regenerateCode?: boolean;
      password?: string;
      clearPassword?: boolean;
      disconnectAll?: boolean;
      revoke?: boolean;
    }) => {
      setRemoteLoading(true);
      try {
        if (remoteInfo?.mode === 'cloud-p2p') {
          const host = ensureCloudHost();
          let data: RemoteHostInfo = host.getInfo();
          if (payload.enabled === true) data = await host.enable();
          if (payload.enabled === false) data = host.disable();
          if (payload.regenerateCode) {
            data = await host.regenerateCode();
            notify('Generated fresh pairing code & QR.', 'success');
          }
          if (payload.password) {
            data = await host.setPassword(payload.password);
            notify('Host password enabled — devices must reconnect.', 'success');
          }
          if (payload.clearPassword) {
            data = await host.clearPassword();
            notify('Host password disabled.', 'info');
          }
          if (payload.disconnectAll) {
            data = host.disconnectAll();
            notify('Disconnected all remote devices.', 'info');
          }
          if (payload.revoke) {
            data = await host.revokeAccess();
            notify('Revoked remote access and rotated room ID & code.', 'info');
          }
          setRemoteInfo(data);
          setRemoteClients(data.connectedClients || 0);
          setRemoteDevices(data.devices || []);
          return;
        }
        const r = await fetch('/api/remote/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!r.ok) throw new Error('Could not update remote host');
        const data = (await r.json()) as RemoteHostInfo;
        setRemoteInfo({ ...data, mode: 'local-lan' });
        setRemoteClients(data.connectedClients || 0);
        setRemoteDevices(data.devices || []);
        if (payload.regenerateCode) notify('Generated fresh pairing code & QR.', 'success');
        if (payload.password) notify('Host password enabled — devices must reconnect.', 'success');
        if (payload.clearPassword) notify('Host password disabled.', 'info');
        if (payload.disconnectAll) notify('Disconnected all remote devices.', 'info');
        if (payload.revoke) notify('Revoked remote access and rotated pairing code.', 'info');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Remote host toggle failed', 'error');
      } finally {
        setRemoteLoading(false);
      }
    },
    [ensureCloudHost, notify, remoteInfo?.mode]
  );

  useEffect(() => {
    pushRemoteSyncSnapshot();
  }, [
    pushRemoteSyncSnapshot,
    liveState,
    prefs.defaultTranslation,
    prefs.operatorMode,
    staged,
    stageState.notes,
    queue,
    activeTopics,
    favorites,
    detectionStatuses,
    projectorStatus,
  ]);

  const executeRemoteCommand = useCallback(
    async (cmd: RemoteCommand) => {
      const code = prefsRef.current.defaultTranslation;
      if (
        (cmd.type === 'approve-detection' ||
          cmd.type === 'reject-detection' ||
          cmd.type === 'display-detection' ||
          cmd.type === 'open-detection') &&
        cmd.detectionId
      ) {
        const item = queueSyncRef.current.find((q) => q.id === cmd.detectionId);
        if (!item) return;
        if (cmd.type === 'reject-detection') {
          setDetectionStatuses((prev) => ({ ...prev, [item.id]: 'rejected' }));
          notify(`Remote rejected ${item.reference}.`, 'info');
          return;
        }
        if (cmd.type === 'approve-detection') {
          if (prefsRef.current.operatorMode === 'manual') {
            notify('Manual Mode active — remote approval ignored.', 'info');
            return;
          }
          setDetectionStatuses((prev) => ({ ...prev, [item.id]: 'approved' }));
          setStaged({
            reference: item.reference,
            translation: item.translation,
            text: item.text,
            book: item.book,
            chapter: item.chapter,
            verseStart: item.verseStart,
            verseEnd: item.verseEnd,
          });
          notify(`Remote approved ${item.reference} (staged).`, 'success');
          return;
        }
        if (cmd.type === 'open-detection') {
          setStaged({
            reference: item.reference,
            translation: item.translation,
            text: item.text,
            book: item.book,
            chapter: item.chapter,
            verseStart: item.verseStart,
            verseEnd: item.verseEnd,
          });
          await updatePrefs({ navBook: item.book, navChapter: item.chapter, navVerse: item.verseStart });
          return;
        }
        if (cmd.type === 'display-detection') {
          const scr = {
            reference: item.reference,
            translation: item.translation,
            text: item.text,
            book: item.book,
            chapter: item.chapter,
            verseStart: item.verseStart,
            verseEnd: item.verseEnd,
          };
          setDetectionStatuses((prev) => ({ ...prev, [item.id]: 'displayed' }));
          setStaged(scr);
          await pushLiveScripture(scr, {
            projectionOn: true,
            screenOn: true,
          });
          notify(`Remote displayed ${item.reference}.`, 'success');
          return;
        }
      }
      if (cmd.type === 'toggle-favorite' && cmd.book && cmd.chapter) {
        const vs = Number(cmd.verseStart || 1);
        const ve = Number(cmd.verseEnd || vs);
        const t = String(cmd.translation || code);
        const grp = await lookupScriptureGroup(t, cmd.book, cmd.chapter, vs, ve);
        if (grp) {
          handleToggleFavorite({
            reference: grp.reference,
            book: grp.book,
            chapter: grp.chapter,
            verseStart: grp.verseStart,
            verseEnd: grp.verseEnd,
            translation: grp.translation,
            text: grp.text,
          });
        }
        return;
      }
      if (cmd.type === 'stage-note-add' && cmd.noteText) {
        const added = makeStageNote(cmd.noteText, 'remote', Boolean(cmd.noteHighlighted));
        updateStageState({
          ...stageStateRef.current,
          notes: [added, ...stageStateRef.current.notes],
        });
        notify('New private stage note added from Remote.', 'info');
        return;
      }
      if (cmd.type === 'stage-note-toggle' && cmd.noteId) {
        updateStageState({
          ...stageStateRef.current,
          notes: stageStateRef.current.notes.map((n) =>
            n.id === cmd.noteId ? { ...n, completed: !n.completed, updatedAt: new Date().toISOString() } : n
          ),
        });
        return;
      }
      if (cmd.type === 'stage-note-delete' && cmd.noteId) {
        updateStageState({
          ...stageStateRef.current,
          notes: stageStateRef.current.notes.filter((n) => n.id !== cmd.noteId),
        });
        return;
      }
      if (cmd.type === 'request-state') {
        pushRemoteSyncSnapshot();
        return;
      }
      if (cmd.type === 'open-projector') {
        const congOut =
          outputsRef.current.find((o) => o.mode === 'congregation') ||
          outputsRef.current.find((o) => o.mode !== 'stage' && o.type !== 'stage' && o.type !== 'ndi') || {
            id: 'main-projector',
            name: 'Main Congregation Projector',
            type: 'congregation' as const,
            mode: 'congregation' as const,
            displayId: null,
            enabled: true,
            sizeMode: 'ratio' as const,
            width: 16,
            height: 9,
            orientation: 'landscape' as const,
            fitMode: 'contain' as const,
            autoScale: true,
            scaleMultiplier: 1,
            alwaysOnTop: true,
            fullscreen: true,
          };

        // Preserve current scripture & settings; show immediately on Projection ON
        const currentScr = liveStateRef.current.scripture || staged;
        if (currentScr) {
          await pushLiveScripture(currentScr, { projectionOn: true, screenOn: true, live: true, blanked: false });
        }

        if (window.churchflowDesktop?.openOutput) {
          const allDisplays = await window.churchflowDesktop.getDisplays().catch(() => []);
          const externalDisp =
            (congOut.displayId !== null && allDisplays.find((d) => d.id === congOut.displayId)) ||
            allDisplays.find((d) => !d.isPrimary) ||
            null;
          const target = externalDisp || allDisplays[0] || null;
          await window.churchflowDesktop.openOutput({
            outputId: congOut.id,
            displayId: target?.id ?? congOut.displayId,
            route: 'output',
            fullscreen: true,
            alwaysOnTop: true,
            forceFullscreenPrimary: false,
            name: `ChurchFlow AI — ${congOut.name}`,
          });
          if (!externalDisp) {
            const msg = 'No external HDMI projector detected — opened Main Congregation Display on primary monitor.';
            setProjectorStatus({ message: msg, level: 'warning', updatedAt: Date.now() });
            notify(msg, 'info');
          } else {
            const msg = `${congOut.name} active on ${externalDisp.label || `Display ${externalDisp.id}`} (Fullscreen, Always on Top).`;
            setProjectorStatus({ message: msg, level: 'ok', updatedAt: Date.now() });
            notify(msg, 'success');
          }
          return;
        }

        // Browser fallback: opens/reuses the SAME named congregation output window (never duplicates, never opens Stage)
        const base = `${window.location.origin}${window.location.pathname}`;
        const targetUrl = `${base}#/output?outputId=${encodeURIComponent(congOut.id)}`;
        const win = window.open(
          targetUrl,
          `churchflow_out_${congOut.id}`,
          'popup=yes,width=1280,height=720,menubar=no,toolbar=no,location=no,status=no'
        );
        if (!win) {
          const msg = 'Laptop browser blocked the projector popup. Click Projector once on the laptop, or use the Desktop app for automatic HDMI fullscreen.';
          setProjectorStatus({ message: msg, level: 'warning', updatedAt: Date.now() });
          notify(msg, 'info');
        } else {
          win.focus();
          const msg = currentScr
            ? `${congOut.name} activated with ${currentScr.reference}. (Use the Desktop app for automatic borderless HDMI fullscreen & taskbar hiding.)`
            : `${congOut.name} opened in standby (no scripture selected yet).`;
          setProjectorStatus({ message: msg, level: 'ok', updatedAt: Date.now() });
          notify(`Remote activated ${congOut.name}.`, 'success');
        }
        return;
      }
      if (cmd.type === 'projection-on') {
        const target = liveStateRef.current.scripture || staged;
        if (target) {
          await pushLiveScripture(target, { projectionOn: true, screenOn: liveStateRef.current.screenOn ?? true });
        }
        if (window.churchflowDesktop?.openOutput) {
          await activateProjectionOutputs();
        }
        return;
      }
      if (cmd.type === 'projection-off') {
        await pushLiveScripture(liveStateRef.current.scripture || staged, {
          projectionOn: false,
          screenOn: liveStateRef.current.screenOn ?? true,
        });
        return;
      }
      if (cmd.type === 'screen-on') {
        await pushLiveScripture(liveStateRef.current.scripture || staged, {
          projectionOn: liveStateRef.current.projectionOn ?? liveStateRef.current.isLive,
          screenOn: true,
        });
        return;
      }
      if (cmd.type === 'screen-off') {
        await pushLiveScripture(liveStateRef.current.scripture || staged, {
          projectionOn: liveStateRef.current.projectionOn ?? liveStateRef.current.isLive,
          screenOn: false,
        });
        return;
      }
      if (cmd.type === 'next-verse') return handleStepVerse(1, 'verse', true);
      if (cmd.type === 'prev-verse') return handleStepVerse(-1, 'verse', true);
      if (cmd.type === 'next-chapter') return handleStepVerse(1, 'chapter', true);
      if (cmd.type === 'prev-chapter') return handleStepVerse(-1, 'chapter', true);
      if (cmd.type === 'switch-translation' && cmd.translation) {
        const t = String(cmd.translation);
        await ensureTranslationReady(t).catch(() => {});
        await updatePrefs({ defaultTranslation: t });
        const refSrc = staged || liveStateRef.current.scripture;
        if (refSrc) {
          const grp = await lookupScriptureGroup(t, refSrc.book, refSrc.chapter, refSrc.verseStart, refSrc.verseEnd);
          if (grp) {
            const scr = {
              reference: grp.reference,
              translation: grp.translation,
              text: grp.text,
              book: grp.book,
              chapter: grp.chapter,
              verseStart: grp.verseStart,
              verseEnd: grp.verseEnd,
            };
            setStaged(scr);
            if (liveStateRef.current.projectionOn ?? liveStateRef.current.isLive) {
              await pushLiveScripture(scr, {
                projectionOn: true,
                screenOn: liveStateRef.current.screenOn ?? true,
              });
            }
          }
        }
        return;
      }
      if (cmd.type === 'search' && cmd.query !== undefined) {
        const q = String(cmd.query).trim();
        remoteSearchQueryRef.current = q;
        if (!q) {
          remoteSearchResultsRef.current = [];
          pushRemoteSyncSnapshot();
          return;
        }
        const parsed = parseBibleReference(q);
        if (parsed) {
          const nums = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
          const grp = await lookupScriptureGroup(code, parsed.book, parsed.chapter, nums[0] || 1, nums[1] || nums[0] || 1);
          remoteSearchResultsRef.current = grp ? grp.verses : [];
        } else {
          remoteSearchResultsRef.current = await searchBibleVerses(code, q, undefined, 12);
        }
        pushRemoteSyncSnapshot();
        return;
      }
      if (cmd.type === 'select-verse' || cmd.type === 'display-scripture') {
        let book = String(cmd.book || '');
        let ch = Number(cmd.chapter || 1);
        let vs = Number(cmd.verseStart || 1);
        let ve = Number(cmd.verseEnd || vs);
        if (!book && cmd.query) {
          const qStr = String(cmd.query).trim();
          const parsed = parseBibleReference(qStr);
          if (parsed) {
            const nums = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
            book = parsed.book;
            ch = parsed.chapter;
            vs = nums[0] || 1;
            ve = nums[1] || vs;
          } else {
            const hits = await searchBibleVerses(code, qStr, undefined, 1);
            if (hits[0]) {
              book = hits[0].book;
              ch = hits[0].chapter;
              vs = hits[0].verse;
              ve = hits[0].verse;
            }
          }
        }
        if (!book) {
          if (cmd.type === 'display-scripture' && staged) {
            await pushLiveScripture(staged, {
              projectionOn: true,
              screenOn: liveStateRef.current.screenOn ?? true,
            });
          }
          return;
        }
        const grp = await lookupScriptureGroup(code, book, ch, vs, ve);
        if (!grp) return;
        const scr = {
          reference: grp.reference,
          translation: grp.translation,
          text: grp.text,
          book: grp.book,
          chapter: grp.chapter,
          verseStart: grp.verseStart,
          verseEnd: grp.verseEnd,
        };
        setStaged(scr);
        await updatePrefs({ navBook: grp.book, navChapter: grp.chapter, navVerse: grp.verseStart });
        if (cmd.type === 'display-scripture') {
          await pushLiveScripture(scr, {
            projectionOn: true,
            screenOn: liveStateRef.current.screenOn ?? true,
          });
        }
      }
    },
    [activateProjectionOutputs, handleStepVerse, handleToggleFavorite, notify, pushLiveScripture, pushRemoteSyncSnapshot, staged, updatePrefs, updateStageState]
  );

  const execRemoteRef = useRef(executeRemoteCommand);
  execRemoteRef.current = executeRemoteCommand;

  useEffect(() => {
    if (!remoteInfo?.hostSupported || !remoteInfo.enabled || remoteInfo.mode === 'cloud-p2p') {
      remoteWsRef.current?.close();
      remoteWsRef.current = null;
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/remote?role=host`);
    remoteWsRef.current = ws;
    ws.onopen = () => {
      pushRemoteSyncSnapshot();
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'remote-clients') {
          setRemoteClients(Number(msg.count || 0));
          if (Array.isArray(msg.devices)) setRemoteDevices(msg.devices as RemoteDeviceInfo[]);
        } else if (msg.type === 'command' && msg.command) {
          execRemoteRef.current(msg.command as RemoteCommand);
        }
      } catch {
        // ignore malformed frames
      }
    };
    ws.onclose = () => {
      if (remoteWsRef.current === ws) remoteWsRef.current = null;
    };
    return () => {
      ws.close();
    };
  }, [remoteInfo?.hostSupported, remoteInfo?.enabled, remoteInfo?.pairingCode, pushRemoteSyncSnapshot]);

  const handleSwitchLiveTranslation = async (code: string) => {
    try {
      await ensureTranslationReady(code);
      await reloadDbMeta();
    } catch (err) {
      notify(err instanceof Error ? err.message : `Could not load ${code} database.`, 'error');
      return;
    }
    await updatePrefs({ defaultTranslation: code });
    // Preserve current displayed & staged scripture reference when switching translations
    if (staged) {
      const stagedGrp = await lookupScriptureGroup(
        code,
        staged.book,
        staged.chapter,
        staged.verseStart,
        staged.verseEnd
      );
      if (stagedGrp) {
        setStaged({
          reference: stagedGrp.reference,
          translation: stagedGrp.translation,
          text: stagedGrp.text,
          book: stagedGrp.book,
          chapter: stagedGrp.chapter,
          verseStart: stagedGrp.verseStart,
          verseEnd: stagedGrp.verseEnd,
        });
      }
    }
    if (liveState.scripture) {
      const grp = await lookupScriptureGroup(
        code,
        liveState.scripture.book,
        liveState.scripture.chapter,
        liveState.scripture.verseStart,
        liveState.scripture.verseEnd
      );
      if (grp) {
        await pushLiveScripture({
          reference: grp.reference,
          translation: grp.translation,
          text: grp.text,
          book: grp.book,
          chapter: grp.chapter,
          verseStart: grp.verseStart,
          verseEnd: grp.verseEnd,
        });
      }
    }
    notify(`Active translation switched to ${code}`, 'success');
  };

  const handleOpenProjector = async (displayId?: number) => {
    const res = await openProjectorDisplay(displayId);
    if (res.blocked) {
      notify('Popup blocked by browser. Use the /#/output link to open in a new tab.', 'info');
    } else if (res.usedNative) {
      notify('Opened borderless Projector Window on display.', 'success');
    }
  };

  const renderHighlightedTranscript = (seg: TranscriptSegment) => {
    if (!seg.highlights.length) return seg.text;
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    const sorted = [...seg.highlights].sort((a, b) => a.start - b.start);
    sorted.forEach((h, idx) => {
      if (h.start > cursor) parts.push(seg.text.slice(cursor, h.start));
      parts.push(
        <mark
          key={idx}
          className="rounded bg-amber-400/25 border border-amber-400/55 px-1 text-amber-100"
          title={`AI Detected: ${h.label}`}
        >
          {seg.text.slice(h.start, h.end)}
        </mark>
      );
      cursor = Math.max(cursor, h.end);
    });
    if (cursor < seg.text.length) parts.push(seg.text.slice(cursor));
    return parts;
  };

  const stMeta = STATUS_META[status];
  const meterPct = Math.min(100, Math.round(telemetry.rms * 100));

  return (
    <div className="flex min-h-screen flex-col bg-obsidian text-slate-100">
      {/* Top Broadcast Control Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-charcoal-750 bg-charcoal-900/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Logo size="sm" badge={isDesktop ? 'DESKTOP' : 'AI'} />
          <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider ${stMeta.cls}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${stMeta.dot}`} />
            {stMeta.label}
          </div>
          <div className="hidden xl:flex items-center gap-1 rounded-lg border border-charcoal-700 bg-charcoal-950 p-0.5 text-[11px]">
            {(['assisted', 'automatic', 'manual'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  // Explicit manual override cancels any pending auto-return timer
                  clearAutoReturnTimer();
                  prefsRef.current = { ...prefsRef.current, operatorMode: m };
                  updatePrefs({ operatorMode: m });
                }}
                className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                  prefs.operatorMode === m ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
                title={
                  m === 'assisted' && modeCountdown !== null
                    ? `Returns to Automatic Mode in ${modeCountdown}s of inactivity (click to hold manually)`
                    : undefined
                }
              >
                {m} Mode
                {m === 'assisted' && prefs.operatorMode === 'assisted' && modeCountdown !== null && (
                  <span className="ml-1.5 font-mono text-[10px] text-indigo-200 tabular-nums">
                    {modeCountdown}s
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTranslations(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
          >
            <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Translations</span>
            <span className="font-mono text-[10px] text-indigo-300">{prefs.defaultTranslation}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowThemes(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
          >
            <Palette className="h-3.5 w-3.5 text-purple-400" />
            <span className="hidden sm:inline">Themes</span>
          </button>

          <button
            type="button"
            onClick={() => {
              fetchNdiStatus();
              setOutputsInitialTab('outputs');
              setShowOutputsModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
            title="Manage Congregation Output, Stage Display, External Monitors & NDI"
          >
            <Monitor className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Outputs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOutputsInitialTab('stage');
              setShowOutputsModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 hover:text-white"
            title="Stage Display Timer, Clock & Private Preacher Notes (never shown to congregation)"
          >
            <Clock className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Stage</span>
            {stageState.notes.filter((n) => !n.completed).length > 0 && (
              <span className="rounded-full bg-amber-400/25 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-amber-100">
                {stageState.notes.filter((n) => !n.completed).length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              fetchRemoteInfo();
              setShowRemoteModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
            title="Pair Phone or iPad Remote Control on church Wi-Fi"
          >
            <Smartphone className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Remote</span>
            {remoteClients > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {remoteClients}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-charcoal-600 bg-charcoal-850 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-800 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5 text-slate-400" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          {!isDesktop && installPrompt && (
            <button
              type="button"
              onClick={async () => {
                await installPrompt.prompt();
                setInstallPrompt(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              title="Install ChurchFlow AI as a standalone desktop app (PWA)"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Install App</span>
            </button>
          )}

          {!isDesktop && desktopZipAvailable && (
            <a
              href="/api/download/desktop"
              download="ChurchFlow-AI-Desktop-v2.0.0.zip"
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/15 px-2.5 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-500/25 hover:text-white"
              title="Download Electron builder source package (Windows, macOS & Linux)"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Desktop Kit</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => handleOpenProjector()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-accent-blue to-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Projector
          </button>
        </div>
      </header>

      {/* Main 3-Panel Broadcast Studio */}
      <div className="grid flex-1 grid-cols-1 gap-0 lg:grid-cols-12 min-h-0">
        {/* ==================== LEFT PANEL: AUDIO & BIBLE CONTROLS ==================== */}
        <aside className="flex flex-col gap-4 border-b border-charcoal-750 bg-charcoal-900/80 p-4 lg:col-span-3 lg:border-b-0 lg:border-r lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto">
          {/* Audio Input & AI Listening Controls */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Mic className="h-3.5 w-3.5 text-indigo-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Audio &amp; AI Listening
                </h2>
              </div>
              <span className={`font-mono text-[10px] ${telemetry.connected ? 'text-emerald-400' : 'text-slate-500'}`}>
                {telemetry.connected ? 'INPUT LIVE' : 'NO SIGNAL'}
              </span>
            </div>

            {/* Start / Pause / Stop */}
            <div className="grid grid-cols-3 gap-1.5">
              {!isListening ? (
                <button
                  type="button"
                  onClick={() => handleStartListening()}
                  className="col-span-3 flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start AI Listening
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className={`col-span-2 flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition-colors ${
                      isPaused
                        ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    {isPaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
                    {isPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopListening}
                    className="flex items-center justify-center gap-1 rounded-lg bg-red-600 py-2 text-xs font-semibold text-white hover:bg-red-500"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Stop
                  </button>
                </>
              )}
            </div>

            {/* Audio Source Mode */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-charcoal-950 p-0.5 border border-charcoal-750 text-[11px]">
              <button
                type="button"
                onClick={() => setAudioSourceMode('device')}
                className={`rounded-md py-1 font-medium ${audioSourceMode === 'device' ? 'bg-charcoal-800 text-white' : 'text-slate-400'}`}
              >
                Mic / USB Mixer
              </button>
              <button
                type="button"
                disabled={!systemAudioSupported}
                onClick={() => setAudioSourceMode('system-audio')}
                className={`rounded-md py-1 font-medium disabled:opacity-40 disabled:cursor-not-allowed ${
                  audioSourceMode === 'system-audio' ? 'bg-charcoal-800 text-white' : 'text-slate-400'
                }`}
                title={
                  systemAudioSupported
                    ? 'Capture browser-supported tab/system audio loopback'
                    : 'System audio capture is not supported in this browser'
                }
              >
                System Audio {!systemAudioSupported ? '(N/A)' : ''}
              </button>
            </div>

            {audioSourceMode === 'device' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-slate-400">Input Device</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await requestMicrophonePermission();
                        if (res.ok) {
                          await refreshDevices();
                          notify('Audio device names unlocked (USB mics & mixers listed).', 'success');
                        } else {
                          notify(res.error || 'Microphone permission denied.', 'error');
                        }
                      }}
                      className="text-[10px] text-emerald-400 hover:text-emerald-200"
                      title="Grant browser permission to display full USB device names (e.g. Zoom LiveTrak L-20)"
                    >
                      Unlock Names
                    </button>
                    <button
                      type="button"
                      onClick={refreshDevices}
                      className="inline-flex items-center gap-1 text-[10px] text-indigo-400 hover:text-indigo-200"
                    >
                      <RefreshCw className="h-2.5 w-2.5" />
                      Refresh
                    </button>
                  </div>
                </div>
                <select
                  aria-label="Audio Input Device"
                  value={prefs.selectedDeviceId}
                  onChange={(e) => updatePrefs({ selectedDeviceId: e.target.value })}
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="default">System Default Microphone / Mixer</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 leading-snug">
                  Supports built-in mics, USB mics, audio interfaces, USB mixers &amp; <strong>Zoom LiveTrak L-20</strong>. Click <em>Unlock Names</em> if labels look blank.
                </p>
              </div>
            ) : (
              <p className="rounded-lg border border-charcoal-700 bg-charcoal-900 p-2 text-[10.5px] leading-relaxed text-slate-400">
                {systemAudioSupported
                  ? 'Browser supports display media audio capture (Chromium desktop). When prompted, choose the tab/screen and check "Share system audio". For dedicated mixers, use Mic / USB Mixer.'
                  : 'System audio capture is not supported in this browser. Connect your audio via USB interface or virtual loopback device.'}
              </p>
            )}

            {/* Speech Provider */}
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Speech Recognition Provider</label>
              <select
                value={prefs.speechProvider}
                onChange={(e) => updatePrefs({ speechProvider: e.target.value as SpeechProviderId })}
                className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-[11px] text-white"
              >
                <option value="web-speech">
                  Browser Web Speech {isWebSpeechSupported() ? '(Ready)' : '(Unsupported here)'}
                </option>
                <option value="deepgram-ws">
                  Deepgram Live WS {aiStatus?.hasDeepgramKey ? '(Key Ready)' : '(Needs API Key)'}
                </option>
                <option value="manual">Manual Test Input (No Mic)</option>
              </select>
            </div>

            {/* Live Audio Level Meter */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-400">LEVEL</span>
                <span className={telemetry.clipping ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                  {telemetry.db <= -59 ? '-∞ dB' : `${telemetry.db.toFixed(1)} dB`}
                  {telemetry.clipping ? ' CLIP' : ''}
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-charcoal-950 border border-charcoal-700">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${meterPct}%`,
                    background:
                      meterPct > 86
                        ? 'linear-gradient(90deg, #10b981, #f59e0b 70%, #ef4444)'
                        : meterPct > 60
                          ? 'linear-gradient(90deg, #10b981, #f59e0b)'
                          : 'linear-gradient(90deg, #10b981, #34d399)',
                  }}
                />
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = !prefs.monitorEnabled;
                    updatePrefs({ monitorEnabled: next });
                    audioEngineRef.current?.setMonitorEnabled(next);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md border py-1 text-[10.5px] font-medium ${
                    prefs.monitorEnabled
                      ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                      : 'border-charcoal-600 bg-charcoal-900 text-slate-400 hover:text-white'
                  }`}
                  title="Monitor input audio through headphones (muted by default)"
                >
                  {prefs.monitorEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                  Monitor
                </button>
                <button
                  type="button"
                  disabled={audioTesting}
                  onClick={handleAudioTest}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-charcoal-600 bg-charcoal-900 py-1 text-[10.5px] font-medium text-slate-300 hover:text-white disabled:opacity-50"
                >
                  <Activity className="h-3 w-3 text-emerald-400" />
                  {audioTesting ? 'Testing…' : 'Audio Test'}
                </button>
              </div>
            </div>

            {engineNotice && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2 text-[10.5px] leading-snug text-amber-200 flex items-start gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400" />
                <div className="space-y-1">
                  <span>{engineNotice}</span>
                  {status === 'interrupted' && (
                    <button
                      type="button"
                      onClick={() => audioEngineRef.current?.tryReconnect().then((ok) => ok && setStatus('listening'))}
                      className="block underline font-medium text-amber-100"
                    >
                      Try Reconnect
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Fast Unified Search for Scripture (abbreviations, speed-typing, words/phrases, Double-Enter display) */}
          <section className="flex flex-1 flex-col rounded-xl border border-charcoal-750 bg-charcoal-850 overflow-hidden min-h-[300px]">
            <div className="border-b border-charcoal-750 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-200">
                  <Search className="h-3.5 w-3.5 text-indigo-400" />
                  Search for Scripture
                </span>
                <span className="font-mono text-[10px] text-indigo-300">{prefs.defaultTranslation}</span>
              </div>
              {enterArmedKey && (
                <div className="rounded-md border border-amber-400/45 bg-amber-400/10 px-2 py-1 font-mono text-[9.5px] text-amber-200">
                  Press Enter again → Display on Projector
                </div>
              )}
              <div className="relative">
                <input
                  ref={leftSearchInputRef}
                  type="search"
                  aria-label="Search for Scripture"
                  autoComplete="off"
                  value={searchQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => window.setTimeout(() => setShowSuggestions(false), 160)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEnterArmedKey(null);
                    setActiveSuggestionIdx(0);
                    setShowSuggestions(true);
                    // Instant ambiguity-safe abbreviation expansion on Space: "GEN " -> "Genesis "
                    if (val.endsWith(' ')) {
                      const trimmed = val.trim();
                      if (/^(?:[1-3]\s*)?[A-Za-z.]+$/.test(trimmed)) {
                        const expanded = tryExpandBookPrefix(trimmed);
                        if (expanded) {
                          setSearchQuery(`${expanded.name} `);
                          return;
                        }
                      }
                    }
                    setSearchQuery(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && searchSuggestions.length > 0) {
                      e.preventDefault();
                      setShowSuggestions(true);
                      setActiveSuggestionIdx((i) => Math.min(searchSuggestions.length - 1, i + 1));
                    } else if (e.key === 'ArrowUp' && searchSuggestions.length > 0) {
                      e.preventDefault();
                      setActiveSuggestionIdx((i) => Math.max(0, i - 1));
                    } else if (e.key === 'Escape') {
                      setShowSuggestions(false);
                    } else if (e.key === 'Tab' && searchQuery.trim()) {
                      const exp = tryExpandBookPrefix(searchQuery.trim());
                      if (exp) {
                        e.preventDefault();
                        setSearchQuery(`${exp.name} `);
                      }
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const activeSug = showSuggestions ? searchSuggestions[activeSuggestionIdx] : null;
                      if (activeSug) {
                        handleSelectSearchSuggestion(activeSug, false);
                        return;
                      }
                      const parsed = parseBibleReference(searchQuery);
                      if (parsed) {
                        const nums = parsed.verseSpec.split('-').map((n) => parseInt(n.trim(), 10));
                        handleSelectSearchSuggestion(
                          {
                            label: `${parsed.book} ${parsed.chapter}:${parsed.verseSpec}`,
                            subtitle: parsed.hasExplicitVerse ? 'Exact reference' : 'Open chapter',
                            book: parsed.book,
                            chapter: parsed.chapter,
                            verseStart: nums[0] || 1,
                            verseEnd: nums[1] || nums[0] || 1,
                            kind: parsed.hasExplicitVerse ? 'exact' : 'chapter',
                          },
                          false
                        );
                        return;
                      }
                      const exp = tryExpandBookPrefix(searchQuery.trim());
                      if (exp && !searchQuery.includes(' ')) {
                        setSearchQuery(`${exp.name} `);
                        setShowSuggestions(true);
                        return;
                      }
                      if (searchResults.length > 0) {
                        const top = searchResults[0];
                        const key = `${top.translation}|${top.book}|${top.chapter}|${top.verse}|${top.verse}`;
                        handleSelectSearchSuggestion(
                          {
                            label: `${top.book} ${top.chapter}:${top.verse}`,
                            subtitle: 'Search result',
                            book: top.book,
                            chapter: top.chapter,
                            verseStart: top.verse,
                            verseEnd: top.verse,
                            kind: 'exact',
                          },
                          enterArmedKey === key
                        );
                      }
                    }
                  }}
                  placeholder="GEN 21 4, JOS 1 9, PHIL 4 13, grace…"
                  className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                {showSuggestions && searchSuggestions.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Bible Reference Suggestions"
                    className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-lg border border-charcoal-600 bg-charcoal-950 shadow-xl"
                  >
                    {searchSuggestions.map((sug, idx) => (
                      <button
                        key={`${sug.label}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={idx === activeSuggestionIdx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSearchSuggestion(sug);
                        }}
                        className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[11.5px] transition-colors ${
                          idx === activeSuggestionIdx
                            ? 'bg-indigo-600/30 text-white'
                            : 'text-slate-300 hover:bg-charcoal-800'
                        }`}
                      >
                        <span className="font-medium">{sug.label}</span>
                        <span className="font-mono text-[9.5px] uppercase text-indigo-300">{sug.kind}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <select
                value={searchBook}
                onChange={(e) => setSearchBook(e.target.value)}
                className="w-full rounded-lg border border-charcoal-600 bg-charcoal-900 px-2 py-1 text-[11px] text-slate-300"
              >
                <option value="">All Books in {prefs.defaultTranslation}</option>
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-charcoal-750/70 max-h-[360px]">
              {searchResults.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No matching verses in {prefs.defaultTranslation}.</p>
              ) : (
                searchResults.map((v) => {
                  const refStr = `${v.book} ${v.chapter}:${v.verse}`;
                  const isFav = favorites.some((f) => f.id === makeFavoriteId(prefs.defaultTranslation, refStr));
                  return (
                  <div key={v.id} className="p-2.5 hover:bg-charcoal-800/70 transition-colors space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-indigo-300">
                        {refStr}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFavorite({
                              reference: refStr,
                              book: v.book,
                              chapter: v.chapter,
                              verseStart: v.verse,
                              verseEnd: v.verse,
                              translation: prefs.defaultTranslation,
                              text: v.text,
                            })
                          }
                          aria-label={isFav ? `Remove ${refStr} from favourites` : `Add ${refStr} to favourites`}
                          title={isFav ? 'Remove from Favourites' : 'Save to Favourites'}
                          className={`rounded p-0.5 ${isFav ? 'text-amber-300' : 'text-slate-500 hover:text-amber-300'}`}
                        >
                          <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddVerseToQueue(v, false)}
                          className="rounded border border-charcoal-600 bg-charcoal-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-white"
                          title="Add to queue"
                        >
                          + Queue
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddVerseToQueue(v, true)}
                          className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-500"
                          title="Display on projector"
                        >
                          Show
                        </button>
                      </div>
                    </div>
                    <p className="line-clamp-2 font-serif text-[11.5px] leading-snug text-slate-300">{v.text}</p>
                  </div>
                  );
                })
              )}
            </div>
          </section>

          {/* ChurchFlow AI Assistant (below Search for Scripture, real local Bible DB + command engine) */}
          <BibleAssistantChat
            translation={prefs.defaultTranslation}
            favorites={favorites}
            onOpenGroup={(grp) => {
              triggerManualActivity();
              updatePrefs({ navBook: grp.book, navChapter: grp.chapter, navVerse: grp.verseStart });
              setStaged({
                reference: grp.reference,
                translation: grp.translation,
                text: grp.text,
                book: grp.book,
                chapter: grp.chapter,
                verseStart: grp.verseStart,
                verseEnd: grp.verseEnd,
              });
            }}
            onDisplayGroup={(grp) => handleQueueScriptureGroup(grp, true)}
            onToggleFavorite={handleToggleFavorite}
            onExecuteNav={executeVoiceNavCommand}
            onNotify={notify}
          />
        </aside>

        {/* ==================== CENTRE PANEL: LIVE TRANSCRIPT & AI SCRIPTURE QUEUE ==================== */}
        <main className="flex flex-col gap-4 bg-obsidian p-4 lg:col-span-5 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto">
          {/* Live Transcript Panel */}
          <section className="shrink-0 rounded-xl border border-charcoal-750 bg-charcoal-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-750 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Radio className={`h-3.5 w-3.5 ${isListening && !isPaused ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Live Transcript &amp; Reference Detection
                </h2>
              </div>
              {segments.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSegments([]);
                    setActiveTopics([]);
                    setPendingVoiceNav(null);
                    resetSermonContext();
                    contextRef.current = [];
                    processedSentencesRef.clear();
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-200"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="max-h-44 min-h-[112px] overflow-y-auto p-3.5 space-y-2 text-[13px] leading-relaxed">
              {segments.length === 0 && !partialText ? (
                <p className="text-xs text-slate-500 italic">
                  Start AI Listening to stream real-time preaching audio, or enter a spoken line below to test reference &amp; semantic detection against the local Bible database.
                </p>
              ) : (
                segments.map((seg) => (
                  <div key={seg.id} className="flex gap-2.5">
                    <span className="shrink-0 pt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                      {seg.timestamp}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-slate-200">{renderHighlightedTranscript(seg)}</p>
                      {seg.rawText && seg.rawText !== seg.text && (
                        <p className="text-[10px] text-slate-500" title={(seg.corrections || []).map((c) => `${c.from} → ${c.to}`).join(', ')}>
                          <span className="mr-1 rounded border border-amber-400/35 bg-amber-400/10 px-1 py-0.2 font-mono text-[9px] text-amber-300">
                            AI CORRECTED
                          </span>
                          Raw: {seg.rawText}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
              {partialText && (
                <div className="flex gap-2.5 text-indigo-300/90 italic">
                  <span className="shrink-0 pt-0.5 font-mono text-[10px]">LIVE</span>
                  <p>{partialText}…</p>
                </div>
              )}
            </div>

            {/* Honest Manual Utterance Test Bar (runs real detection engine — NOT fake transcription) */}
            <div className="border-t border-charcoal-750 bg-charcoal-950/80 p-3 space-y-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualUtterance.trim()) return;
                  processUtterance(manualUtterance);
                  setManualUtterance('');
                }}
                className="flex gap-2"
              >
                <input
                  value={manualUtterance}
                  onChange={(e) => setManualUtterance(e.target.value)}
                  placeholder="Type or paste a preached sentence to detect scriptures…"
                  className="flex-1 rounded-lg border border-charcoal-600 bg-charcoal-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Send className="h-3 w-3" />
                  Analyze
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono text-slate-500">Try:</span>
                {TEST_PROMPTS.map((tp) => (
                  <button
                    key={tp.label}
                    type="button"
                    onClick={() => processUtterance(tp.line)}
                    className="rounded-md border border-charcoal-700 bg-charcoal-850 px-2 py-0.5 text-[10px] text-slate-300 hover:border-indigo-400/50 hover:text-white transition-colors"
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Dedicated Scripture Detection Queue */}
          <section className="flex shrink-0 flex-col rounded-xl border border-charcoal-750 bg-charcoal-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-750 px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Scripture Detection Queue ({queue.length})
                </h2>
                {activeTopics.length > 0 && (
                  <span
                    className="rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 font-mono text-[9px] text-purple-200"
                    title="Active sermon context topic"
                  >
                    {activeTopics[0]}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
                  {prefs.operatorMode === 'assisted'
                    ? modeCountdown !== null
                      ? `ASSISTED · AUTO IN ${modeCountdown}s`
                      : 'MANUAL APPROVAL'
                    : `AUTO >= ${prefs.autoDisplayThreshold}%`}
                </span>
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQueue((prev) => prev.filter((q) => q.locked))}
                    className="text-[11px] text-slate-400 hover:text-red-300"
                  >
                    Clear Unlocked
                  </button>
                )}
              </div>
            </div>

            {pendingVoiceNav && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-indigo-300">
                    Voice Command (Assisted Approval)
                  </span>
                  <p className="truncate text-[11.5px] text-slate-100">
                    {pendingVoiceNav.reason} — <span className="italic text-slate-300">&ldquo;{pendingVoiceNav.spokenText}&rdquo;</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingVoiceNav(null)}
                    className="rounded border border-charcoal-600 bg-charcoal-900 px-2.5 py-1 text-[10.5px] text-slate-300 hover:text-white"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => executeVoiceNavCommand(pendingVoiceNav)}
                    className="rounded bg-indigo-600 px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-indigo-500"
                  >
                    Approve
                  </button>
                </div>
              </div>
            )}

            <div className="min-h-[150px] max-h-[320px] overflow-y-auto p-3 space-y-2.5">
              {queue.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-charcoal-700 text-center px-6">
                  <Sparkles className="mb-2 h-6 w-6 text-indigo-400/60" />
                  <p className="text-xs font-medium text-slate-300">Detection Queue is Ready</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Exact spoken references, quotations, Bible stories, and semantic matches appear here with confidence scores and reasoning.
                  </p>
                </div>
              ) : (
                queue.map((item, idx) => {
                  const badge = DETECTION_BADGE[item.detectionType];
                  const isOnAir =
                    liveState.isLive &&
                    liveState.scripture?.reference === item.reference &&
                    liveState.scripture?.translation === item.translation;

                  return (
                    <article
                      key={item.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        isOnAir
                          ? 'border-red-500/70 bg-red-500/[0.06]'
                          : item.locked
                            ? 'border-amber-400/50 bg-amber-500/[0.04]'
                            : 'border-charcoal-700 bg-charcoal-850 hover:border-charcoal-500'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3
                            className={`rounded px-1.5 py-0.5 text-sm font-semibold ${
                              item.reason === 'Selected via Manual Bible Navigation'
                                ? 'text-white'
                                : 'border border-amber-400/50 bg-amber-400/20 text-amber-100'
                            }`}
                          >
                            {item.reference}
                          </h3>
                          <span className="rounded bg-charcoal-750 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                            {item.translation}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                              item.reason === 'Selected via Manual Bible Navigation'
                                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                                : badge.cls
                            }`}
                          >
                            {item.reason === 'Selected via Manual Bible Navigation' ? 'MANUAL' : badge.label}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-emerald-400">
                            {item.confidence}%
                          </span>
                          <span className="rounded border border-slate-600/60 bg-charcoal-900/70 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                            {item.detectionType === 'exact_reference' || item.detectionType === 'exact_quotation'
                              ? 'EXPLICIT'
                              : 'CONTEXTUAL'}
                          </span>
                          {(() => {
                            const rawSt = detectionStatuses[item.id];
                            const stLabel = isOnAir
                              ? 'Displayed'
                              : rawSt === 'approved'
                                ? 'Approved'
                                : rawSt === 'rejected'
                                  ? 'Rejected'
                                  : rawSt === 'displayed'
                                    ? 'Displayed'
                                    : 'Pending';
                            const stCls =
                              stLabel === 'Displayed'
                                ? 'border-red-500/40 bg-red-500/15 text-red-200'
                                : stLabel === 'Approved'
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                                  : stLabel === 'Rejected'
                                    ? 'border-slate-500/40 bg-slate-500/15 text-slate-300'
                                    : 'border-amber-500/40 bg-amber-500/15 text-amber-200';
                            return (
                              <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${stCls}`}>
                                {stLabel}
                              </span>
                            );
                          })()}
                          {isOnAir && (
                            <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                              ON AIR
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setQueue((prev) =>
                                prev.map((q) => (q.id === item.id ? { ...q, locked: !q.locked } : q))
                              )
                            }
                            className={`rounded p-1 ${item.locked ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'}`}
                            title={item.locked ? 'Unlock item' : 'Lock verse (blocks auto-replace)'}
                          >
                            {item.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setQueue((prev) => {
                                const copy = [...prev];
                                [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                return copy;
                              })
                            }
                            className="rounded p-1 text-slate-500 hover:text-white disabled:opacity-30"
                            title="Move up"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === queue.length - 1}
                            onClick={() =>
                              setQueue((prev) => {
                                const copy = [...prev];
                                [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                                return copy;
                              })
                            }
                            className="rounded p-1 text-slate-500 hover:text-white disabled:opacity-30"
                            title="Move down"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                            className="rounded p-1 text-slate-500 hover:text-red-300"
                            title="Remove from queue"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 font-serif text-[13.5px] leading-relaxed text-slate-200">
                        {item.text}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal-750/70 pt-2">
                        <span className="text-[10.5px] text-slate-400 line-clamp-1 flex-1" title={item.reason}>
                          <span className="font-mono text-slate-500">WHY:</span> {item.reason}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerManualActivity();
                              setStaged({
                                reference: item.reference,
                                translation: item.translation,
                                text: item.text,
                                book: item.book,
                                chapter: item.chapter,
                                verseStart: item.verseStart,
                                verseEnd: item.verseEnd,
                              });
                            }}
                            className="rounded-md border border-charcoal-600 bg-charcoal-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-charcoal-750"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerManualActivity();
                              pushLiveScripture({
                                reference: item.reference,
                                translation: item.translation,
                                text: item.text,
                                book: item.book,
                                chapter: item.chapter,
                                verseStart: item.verseStart,
                                verseEnd: item.verseEnd,
                              });
                            }}
                            className="rounded-md bg-gradient-to-r from-accent-blue to-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:brightness-110"
                          >
                            Display
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {/* Dedicated Manual Bible Navigation (100% independent of AI detection) */}
          <ManualBibleNav
            translations={translations}
            selectedTranslation={prefs.defaultTranslation}
            selectedBook={prefs.navBook || 'Genesis'}
            selectedChapter={prefs.navChapter || 13}
            selectedVerse={prefs.navVerse || 1}
            dbStatus={dbStatus}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onRetryDb={async () => {
              const st = await loadFullKjvBible(true);
              await reloadDbMeta();
              notify(
                st.readiness === 'ready'
                  ? `Full KJV database ready (${st.verseCount.toLocaleString()} verses).`
                  : st.error || 'Could not load full KJV database.',
                st.readiness === 'ready' ? 'success' : 'error'
              );
            }}
            onChangePosition={async (pos) => {
              const translationChanged = pos.translation !== prefsRef.current.defaultTranslation;
              if (translationChanged) {
                try {
                  await ensureTranslationReady(pos.translation);
                  await reloadDbMeta();
                } catch (err) {
                  notify(err instanceof Error ? err.message : `Could not load ${pos.translation}`, 'error');
                  return;
                }
              }
              triggerManualActivity();
              updatePrefs({
                defaultTranslation: pos.translation,
                navBook: pos.book,
                navChapter: pos.chapter,
                navVerse: pos.verse,
              });
            }}
            onSelectVersePreview={(grp) => {
              // Strictly separate Selected (preview) vs Displayed (live projector):
              // Browsing books/chapters/verses NEVER accidentally overwrites the live projector!
              triggerManualActivity();
              setStaged({
                reference: grp.reference,
                translation: grp.translation,
                text: grp.text,
                book: grp.book,
                chapter: grp.chapter,
                verseStart: grp.verseStart,
                verseEnd: grp.verseEnd,
              });
            }}
            onAddToQueue={(grp) => handleQueueScriptureGroup(grp, false)}
            onDisplayOnProjector={(grp) => handleQueueScriptureGroup(grp, true)}
            onNotify={notify}
          />
        </main>

        {/* ==================== RIGHT PANEL: PREVIEW & PRESENTATION CONTROLS ==================== */}
        <aside className="flex flex-col gap-4 border-t border-charcoal-750 bg-charcoal-900/80 p-4 lg:col-span-4 lg:border-l lg:border-t-0 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto">
          {/* LIVE PROGRAM OUTPUT MONITOR */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveState.isLive
                      ? liveState.isBlanked
                        ? 'bg-amber-400'
                        : 'bg-red-500 animate-tally'
                      : 'bg-slate-500'
                  }`}
                />
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-200">
                  {!(liveState.screenOn ?? !liveState.isBlanked)
                    ? 'Projector · Screen OFF'
                    : (liveState.projectionOn ?? liveState.isLive)
                      ? 'Projector · Projection ON'
                      : 'Projector · Projection OFF'}
                </span>
              </div>
              <span className="font-mono text-[10px] text-slate-500">16:9</span>
            </div>

            <div
              className={`overflow-hidden rounded-xl bg-black ${
                !(liveState.screenOn ?? !liveState.isBlanked)
                  ? 'shadow-tally-blank'
                  : (liveState.projectionOn ?? liveState.isLive)
                    ? 'shadow-tally-live'
                    : 'shadow-tally-idle'
              }`}
            >
              <SlideCanvas
                scripture={liveState.scripture}
                theme={liveState.theme}
                isLive={liveState.projectionOn ?? liveState.isLive}
                isBlanked={!(liveState.screenOn ?? !liveState.isBlanked)}
                blankMode="black"
                isStandby={
                  (liveState.screenOn ?? !liveState.isBlanked) &&
                  (!(liveState.projectionOn ?? liveState.isLive) || !liveState.scripture)
                }
                churchLabel={prefs.churchLabel}
              />
            </div>

            {/* Live Transport Buttons: Prev/Next + Projection ON/OFF + Screen ON/OFF (preserves selected/displayed verse & window!) */}
            {(() => {
              const projOn = liveState.projectionOn ?? liveState.isLive;
              const scrOn = liveState.screenOn ?? !liveState.isBlanked;
              return (
                <>
                  <div className="flex items-center justify-between rounded-lg border border-charcoal-750 bg-charcoal-900 px-2.5 py-1.5 font-mono text-[10px]">
                    <span className="flex items-center gap-1.5 text-slate-400">
                      <Tv className="h-3 w-3 text-indigo-400" />
                      Projection:{' '}
                      <strong className={projOn ? 'text-emerald-300' : 'text-amber-300'}>
                        {projOn ? 'ON' : 'OFF'}
                      </strong>
                    </span>
                    <span className="text-slate-400">
                      Screen:{' '}
                      <strong className={scrOn ? 'text-emerald-300' : 'text-red-300'}>
                        {scrOn ? 'ON' : 'OFF'}
                      </strong>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleStepVerse(-1)}
                      className="rounded-lg border border-charcoal-600 bg-charcoal-800 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-750"
                    >
                      ← Prev Verse
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepVerse(1)}
                      className="rounded-lg border border-charcoal-600 bg-charcoal-800 py-1.5 text-xs font-medium text-slate-200 hover:bg-charcoal-750"
                    >
                      Next Verse →
                    </button>
                    <button
                      type="button"
                      disabled={!liveState.scripture && !staged}
                      onClick={() => {
                        pushLiveScripture(liveState.scripture || staged, {
                          projectionOn: true,
                          screenOn: scrOn,
                        });
                        activateProjectionOutputs();
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold disabled:opacity-40 ${
                        projOn
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                          : 'border-charcoal-600 bg-charcoal-800 text-slate-200 hover:border-emerald-500/40'
                      }`}
                    >
                      Projection ON
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushLiveScripture(liveState.scripture || staged, {
                          projectionOn: false,
                          screenOn: scrOn,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                        !projOn
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                          : 'border-charcoal-600 bg-charcoal-800 text-slate-200 hover:border-amber-400/40'
                      }`}
                    >
                      Projection OFF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushLiveScripture(liveState.scripture || staged, {
                          projectionOn: projOn,
                          screenOn: true,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                        scrOn
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                          : 'border-charcoal-600 bg-charcoal-800 text-slate-200 hover:border-emerald-500/40'
                      }`}
                    >
                      <Eye className="h-3 w-3" />
                      Screen ON
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushLiveScripture(liveState.scripture || staged, {
                          projectionOn: projOn,
                          screenOn: false,
                        })
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                        !scrOn
                          ? 'border-red-500/50 bg-red-500/20 text-red-200'
                          : 'border-charcoal-600 bg-charcoal-800 text-slate-200 hover:border-red-500/40'
                      }`}
                    >
                      <EyeOff className="h-3 w-3" />
                      Screen OFF
                    </button>
                  </div>
                </>
              );
            })()}

            {/* Reference Detection Strip (shifted to right panel, YELLOW highlight for AI-detected refs) */}
            {queue.some((q) => q.reason !== 'Selected via Manual Bible Navigation') && (
              <div className="rounded-lg border border-amber-400/35 bg-amber-400/[0.06] p-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                    Reference Detection
                  </span>
                  <span className="font-mono text-[9px] text-amber-200/80">
                    {queue.filter((q) => q.reason !== 'Selected via Manual Bible Navigation').length} AI
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {queue
                    .filter((q) => q.reason !== 'Selected via Manual Bible Navigation')
                    .slice(0, 6)
                    .map((item) => (
                      <button
                        key={`rd-${item.id}`}
                        type="button"
                        onClick={() => {
                          triggerManualActivity();
                          setStaged({
                            reference: item.reference,
                            translation: item.translation,
                            text: item.text,
                            book: item.book,
                            chapter: item.chapter,
                            verseStart: item.verseStart,
                            verseEnd: item.verseEnd,
                          });
                        }}
                        onDoubleClick={() => {
                          triggerManualActivity();
                          pushLiveScripture({
                            reference: item.reference,
                            translation: item.translation,
                            text: item.text,
                            book: item.book,
                            chapter: item.chapter,
                            verseStart: item.verseStart,
                            verseEnd: item.verseEnd,
                          });
                        }}
                        className="rounded border border-amber-400/55 bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-100 hover:bg-amber-400/30"
                        title={`${item.detectionType} · Click to preview · Double-click to display`}
                      >
                        {item.reference}
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Dedicated Favourites Section (right panel below Reference Detection — separate from History) */}
            <section
              aria-label="Favourites"
              className="rounded-lg border border-charcoal-700 bg-charcoal-950/70 p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-amber-300">
                  <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  Favourites ({favorites.length})
                </span>
                {favorites.length > 0 && (
                  <input
                    type="text"
                    aria-label="Filter favourites"
                    value={favSearch}
                    onChange={(e) => setFavSearch(e.target.value)}
                    placeholder="Search favourites…"
                    className="w-32 rounded border border-charcoal-700 bg-charcoal-900 px-1.5 py-0.5 text-[10px] text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                )}
              </div>
              {favorites.length === 0 ? (
                <p className="text-[10.5px] text-slate-500">
                  Click the star icon beside any verse or search result to pin favourites here.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {favorites
                    .filter((f) => {
                      const q = favSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        f.reference.toLowerCase().includes(q) ||
                        f.translation.toLowerCase().includes(q) ||
                        f.text.toLowerCase().includes(q)
                      );
                    })
                    .map((fav) => (
                      <div
                        key={fav.id}
                        className="flex items-start justify-between gap-1.5 rounded border border-charcoal-800 bg-charcoal-900 px-2 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            triggerManualActivity();
                            updatePrefs({ navBook: fav.book, navChapter: fav.chapter, navVerse: fav.verseStart });
                            setStaged({
                              reference: fav.reference,
                              translation: fav.translation,
                              text: fav.text,
                              book: fav.book,
                              chapter: fav.chapter,
                              verseStart: fav.verseStart,
                              verseEnd: fav.verseEnd,
                            });
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-200">
                            <span>{fav.reference}</span>
                            <span className="font-mono text-[9px] text-indigo-300">{fav.translation}</span>
                          </div>
                          <p className="line-clamp-1 font-serif text-[10px] text-slate-400">{fav.text}</p>
                        </button>
                        <div className="flex shrink-0 items-center gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              pushLiveScripture({
                                reference: fav.reference,
                                translation: fav.translation,
                                text: fav.text,
                                book: fav.book,
                                chapter: fav.chapter,
                                verseStart: fav.verseStart,
                                verseEnd: fav.verseEnd,
                              })
                            }
                            className="rounded bg-indigo-600 px-1.5 py-0.5 text-[9.5px] font-semibold text-white hover:bg-indigo-500"
                            title="Display on projector"
                          >
                            Display
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(fav)}
                            aria-label={`Remove ${fav.reference} from favourites`}
                            className="p-0.5 text-amber-300 hover:text-slate-400"
                            title="Remove from Favourites"
                          >
                            <Star className="h-3 w-3 fill-amber-300" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </section>

          {/* STAGED PREVIEW */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-300">
                Staged Preview
              </span>
              {staged && (
                <button
                  type="button"
                  onClick={() => pushLiveScripture(staged)}
                  className="rounded-md bg-gradient-to-r from-accent-blue to-purple-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-110"
                >
                  Display on Projector
                </button>
              )}
            </div>
            <div className="overflow-hidden rounded-lg border border-charcoal-700 bg-black">
              <SlideCanvas
                scripture={staged}
                theme={activeTheme}
                emptyLabel="Click Preview on any queued verse"
              />
            </div>
          </section>

          {/* QUICK THEME & TRANSLATION CONTROLS */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Active Translation &amp; Theme</span>
              <button
                type="button"
                onClick={() => setShowThemes(true)}
                className="text-[11px] font-medium text-indigo-400 hover:text-indigo-200"
              >
                Customize →
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {translations.map((tr) => (
                <button
                  key={tr.code}
                  type="button"
                  onClick={() => handleSwitchLiveTranslation(tr.code)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium ${
                    prefs.defaultTranslation === tr.code
                      ? 'border-indigo-400 bg-indigo-500/20 text-white'
                      : 'border-charcoal-600 bg-charcoal-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {tr.code}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {themes.slice(0, 6).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={async () => {
                    await updatePrefs({ activeThemeId: t.id });
                    await pushLiveScripture(liveState.scripture, {
                      live: liveState.isLive,
                      blanked: liveState.isBlanked,
                      themeOverride: t,
                    });
                    notify(`Theme: ${t.name}`, 'info');
                  }}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors ${
                    prefs.activeThemeId === t.id
                      ? 'border-indigo-400 bg-indigo-500/15 text-white'
                      : 'border-charcoal-700 bg-charcoal-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="truncate">{t.name}</span>
                  {prefs.activeThemeId === t.id && <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />}
                </button>
              ))}
            </div>
          </section>

          {/* RECENT HISTORY */}
          <section className="rounded-xl border border-charcoal-750 bg-charcoal-850 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <History className="h-3.5 w-3.5 text-slate-400" />
              Recent Scripture History
            </div>
            {history.length === 0 ? (
              <p className="text-[11px] text-slate-500">Displayed scriptures appear here for instant recall.</p>
            ) : (
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {history.slice(0, 8).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={async () => {
                      const grp = await searchBibleVerses(h.translation, h.reference, undefined, 1);
                      const v = grp[0];
                      if (v) {
                        await handleAddVerseToQueue(v, true);
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] hover:bg-charcoal-800"
                  >
                    <span className="truncate font-medium text-slate-200">{h.reference}</span>
                    <span className="font-mono text-[10px] text-slate-500">{h.translation}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Electron Multi-Monitor Quick Launch */}
          {isDesktop && displays.length > 1 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-emerald-200">
                <Monitor className="h-4 w-4 text-emerald-400" />
                <span>External Display Ready</span>
              </div>
              <button
                type="button"
                onClick={() => handleOpenProjector(displays.find((d) => !d.isPrimary)?.id)}
                className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
              >
                Send to Screen 2
              </button>
            </div>
          )}

          {!isDesktop && desktopZipAvailable && (
            <div className="rounded-xl border border-charcoal-700 bg-charcoal-850/70 p-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <Laptop className="h-3.5 w-3.5 text-purple-400" />
                Electron desktop build kit available
              </span>
              <a
                href="/api/download/desktop"
                download="ChurchFlow-AI-Desktop-v2.0.0.zip"
                className="font-semibold text-indigo-300 hover:text-indigo-200 underline"
              >
                Download Kit
              </a>
            </div>
          )}
        </aside>
      </div>

      {/* Subtle operator-only creator credit footer (kept off the live projector output) */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-charcoal-750/70 bg-charcoal-950/90 px-4 py-1.5 text-[10.5px] text-slate-500">
        <span className="font-mono tracking-wider uppercase text-slate-500/80">
          ChurchFlow AI · Live Scripture Engine
        </span>
        <span className="inline-flex items-center gap-1.5 tracking-wide text-slate-400">
          <span className="text-slate-500">by</span>
          <span className="rounded border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-indigo-300">
            JOJO TEAMS
          </span>
        </span>
      </footer>

      {/* Modals */}
      <ThemeEditorModal
        open={showThemes}
        onClose={() => setShowThemes(false)}
        themes={themes}
        activeThemeId={prefs.activeThemeId}
        previewScripture={staged || liveState.scripture}
        onApplyTheme={async (theme) => {
          await updatePrefs({ activeThemeId: theme.id });
          if (!theme.isBuiltin) await saveTheme(theme);
          await reloadDbMeta();
          await pushLiveScripture(liveState.scripture, {
            live: liveState.isLive,
            blanked: liveState.isBlanked,
            themeOverride: theme,
          });
          notify(`Applied "${theme.name}" theme`, 'success');
        }}
        onSaveCustomTheme={async (theme) => {
          await saveTheme(theme);
          await reloadDbMeta();
          await updatePrefs({ activeThemeId: theme.id });
          notify(`Saved custom theme "${theme.name}"`, 'success');
        }}
        onDeleteCustomTheme={async (id) => {
          await deleteCustomTheme(id);
          await reloadDbMeta();
          await updatePrefs({ activeThemeId: 'theme-dark-worship' });
          notify('Custom theme deleted', 'info');
        }}
      />

      <TranslationsModal
        open={showTranslations}
        onClose={() => setShowTranslations(false)}
        translations={translations}
        defaultTranslation={prefs.defaultTranslation}
        onSetDefault={(code) => handleSwitchLiveTranslation(code)}
        onChanged={reloadDbMeta}
        onSendToProjector={(grp) =>
          pushLiveScripture({
            reference: grp.reference,
            translation: grp.translation,
            text: grp.text,
            book: grp.book,
            chapter: grp.chapter,
            verseStart: grp.verseStart,
            verseEnd: grp.verseEnd,
          })
        }
        notify={notify}
      />

      <OutputsModal
        open={showOutputsModal}
        initialTab={outputsInitialTab}
        onClose={() => setShowOutputsModal(false)}
        displays={displays}
        outputs={outputs}
        onUpdateOutputs={handleUpdateOutputs}
        liveScripture={liveState.scripture}
        stagedScripture={staged}
        activeTheme={activeTheme}
        projectionOn={liveState.projectionOn ?? liveState.isLive}
        screenOn={liveState.screenOn ?? !liveState.isBlanked}
        ndiStatus={ndiStatus}
        ndiLoading={ndiLoading}
        stageState={stageState}
        onUpdateStage={updateStageState}
        onOpenOutput={handleOpenOutput}
        onCloseOutput={handleCloseOutput}
        onOpenCongregation={(id) => handleOpenProjector(id)}
        onOpenStage={() => {
          const stageOut = outputs.find((o) => o.mode === 'stage' || o.type === 'stage');
          if (stageOut && window.churchflowDesktop?.openOutput) {
            handleOpenOutput(stageOut);
            return;
          }
          const res = openStageDisplay();
          if (res.blocked) notify('Popup blocked. Open /#/stage in a new tab.', 'info');
          else notify('Opened private Stage Display window.', 'success');
        }}
        onRefreshNdi={fetchNdiStatus}
        notify={notify}
      />

      <RemoteHostModal
        open={showRemoteModal}
        onClose={() => setShowRemoteModal(false)}
        info={
          remoteInfo
            ? { ...remoteInfo, connectedClients: remoteClients, devices: remoteDevices }
            : null
        }
        loading={remoteLoading}
        onToggleEnabled={(enabled) => handleRemoteToggle({ enabled })}
        onRegenerateCode={() => handleRemoteToggle({ regenerateCode: true })}
        onSetPassword={(password) => handleRemoteToggle({ password })}
        onClearPassword={() => handleRemoteToggle({ clearPassword: true })}
        onDisconnectAll={() => handleRemoteToggle({ disconnectAll: true })}
        onRevokeAccess={() => handleRemoteToggle({ revoke: true })}
        onRefresh={fetchRemoteInfo}
        notify={notify}
      />

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        prefs={prefs}
        translations={translations}
        onUpdatePrefs={updatePrefs}
        aiStatus={aiStatus}
        onRefreshAiStatus={refreshAiStatus}
        displays={displays}
        onOpenProjectorOnDisplay={handleOpenProjector}
        installPrompt={installPrompt}
        onTriggerPwaInstall={async () => {
          if (!installPrompt) return;
          await installPrompt.prompt();
          setInstallPrompt(null);
        }}
        desktopZipAvailable={desktopZipAvailable}
        diagnosticsSnapshot={{
          audioInput: devices.find((d) => d.deviceId === prefs.selectedDeviceId)?.label || 'Default Microphone',
          audioActive: isListening,
          speechEngine:
            prefs.speechProvider === 'deepgram-ws' && aiStatus?.hasDeepgramKey
              ? isOnline
                ? 'Deepgram Streaming (Online)'
                : 'Deepgram Offline — Internet unavailable'
              : isOnline
                ? 'Web Speech API (Browser; online service on most browsers)'
                : 'Offline — Browser Web Speech unavailable without internet',
          aiStatusText: aiStatus?.hasOpenAiKey
            ? isOnline
              ? `OpenAI Connected (${aiStatus.openAiModel || 'gpt-4o-mini'})`
              : 'Offline — Cloud AI unavailable; Local Bible Engine Active'
            : 'Local Offline Bible Engine Active (no key required)',
          bibleDbText: `${dbStatus.readiness.toUpperCase()} · ${dbStatus.verseCount.toLocaleString()} verses (${prefs.defaultTranslation}) · ${isOnline ? 'Online' : 'Offline Mode'}`,
          projectorStatusText: liveState.isLive
            ? liveState.isBlanked
              ? 'Blanked / Screen Off'
              : `LIVE — ${liveState.scripture?.reference || 'Ready'}`
            : 'Projection Off / Standby',
          remoteHostText: remoteInfo?.enabled
            ? `Active · ${remoteInfo.connectedClients || 0} device(s)`
            : 'Stopped / Disabled',
        }}
        notify={notify}
      />

      <LicenseModal
        open={showLicense}
        licenseText={licenseText}
        onAccept={async () => {
          try {
            localStorage.setItem(LICENSE_STORAGE_KEY, 'accepted');
          } catch {
            // ignore
          }
          if (window.churchflowDesktop?.acceptLicense) {
            await window.churchflowDesktop.acceptLicense().catch(() => {});
          }
          setShowLicense(false);
        }}
      />
    </div>
  );
};
