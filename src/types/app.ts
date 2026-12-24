export type DetectionStatus =
  | 'idle'
  | 'listening'
  | 'transcribing'
  | 'searching'
  | 'detected'
  | 'waiting'
  | 'paused'
  | 'interrupted';

export type OperatorMode = 'assisted' | 'automatic' | 'manual';

export type DetectionType =
  | 'exact_reference'
  | 'exact_quotation'
  | 'bible_story'
  | 'semantic_match'
  | 'related_teaching';

export type SpeechProviderId = 'web-speech' | 'deepgram-ws' | 'manual';

export interface BibleVerse {
  id: string; // `${translationCode}::${book}::${chapter}::${verse}`
  translation: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleTranslation {
  code: string;
  name: string;
  description: string;
  isBuiltin: boolean;
  verseCount: number;
  createdAt: string;
}

export interface ScriptureGroup {
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  verseSpec: string;
  translation: string;
  text: string;
  verses: BibleVerse[];
}

export interface QueueItem {
  id: string;
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  verseSpec: string;
  translation: string;
  text: string;
  detectionType: DetectionType;
  confidence: number; // 0-100
  reason: string;
  detectedAt: string;
  sourceSentence?: string;
  locked: boolean;
}

export interface TranscriptHighlight {
  start: number;
  end: number;
  label: string;
  detectionType: DetectionType;
}

export interface TranscriptSegment {
  id: string;
  text: string;
  rawText?: string;
  corrections?: Array<{ from: string; to: string; reason: string }>;
  isFinal: boolean;
  timestamp: string;
  highlights: TranscriptHighlight[];
}

export interface ScriptureTheme {
  id: string;
  name: string;
  description: string;
  isBuiltin: boolean;
  backgroundType: 'solid' | 'gradient' | 'image';
  backgroundColor: string;
  backgroundGradient: string;
  backgroundImage: string; // relative path like ./backgrounds/nebula-sanctuary.jpg or data URL
  overlayOpacity: number; // 0 - 0.85
  fontFamily: 'serif' | 'sans' | 'display';
  fontSize: number; // container width percentage multiplier (2.2 - 5.6)
  fontWeight: '400' | '500' | '600' | '700';
  textColor: string;
  scriptureBgColor?: string;
  referenceColor: string;
  referenceFontFamily?: 'serif' | 'sans' | 'display';
  referenceFontSize?: number; // container width percentage multiplier (1.1 - 3.6)
  referenceFontWeight?: '400' | '500' | '600' | '700';
  referenceBgColor?: string;
  referenceAlign?: 'left' | 'center' | 'right';
  referenceLetterSpacing?: number; // em (0 - 0.35)
  textAlign: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'center' | 'bottom';
  lineHeight: number; // 1.15 - 1.85
  textShadow: 'none' | 'soft' | 'strong';
  animation: 'fade' | 'rise' | 'none';
  transition: 'fade' | 'instant';
  layout: 'centered' | 'lower-third' | 'card';
  showTranslation: boolean;
}

export interface FavoriteScripture {
  id: string;
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translation: string;
  text: string;
  savedAt: string;
}

export interface LiveOutputState {
  scripture: {
    reference: string;
    translation: string;
    text: string;
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
  } | null;
  theme: ScriptureTheme;
  isLive: boolean;
  isBlanked: boolean;
  projectionOn?: boolean;
  screenOn?: boolean;
  blankMode: 'black' | 'background';
  updatedAt: number;
}

export type BibleDbReadiness = 'initializing' | 'loading-full' | 'ready' | 'starter-only' | 'error';

export interface BibleDbStatus {
  readiness: BibleDbReadiness;
  translationCode: string;
  bookCount: number;
  chapterCount: number;
  verseCount: number;
  error?: string;
  source: 'full-json' | 'starter-fallback' | 'indexeddb-custom' | 'none';
}

export type VoiceNavAction =
  | 'next-verse'
  | 'prev-verse'
  | 'next-chapter'
  | 'prev-chapter'
  | 'next-slide'
  | 'prev-slide'
  | 'prev-passage'
  | 'projection-on'
  | 'projection-off'
  | 'screen-on'
  | 'screen-off'
  | 'display-current'
  | 'switch-translation'
  | 'goto-reference';

export interface VoiceNavCommand {
  id: string;
  action: VoiceNavAction;
  confidence: number;
  spokenText: string;
  reason: string;
  ambiguous?: boolean;
  translationCode?: string;
  translationName?: string;
  reference?: {
    book: string;
    chapter: number;
    verseStart: number;
    verseEnd: number;
    label: string;
  };
  detectedAt: string;
}

export interface RemoteDeviceInfo {
  id: string;
  label: string;
  ip: string;
  connectedAt: string;
}

export interface RemoteHostInfo {
  hostSupported: boolean;
  mode?: 'local-lan' | 'cloud-p2p';
  cloudRoomId?: string;
  statusMessage?: string;
  enabled: boolean;
  port: number;
  lanUrls: string[];
  primaryUrl: string;
  qrDataUrl: string;
  pairingCode: string;
  passwordEnabled: boolean;
  expiresAt: string | null;
  connectedClients: number;
  devices: RemoteDeviceInfo[];
}

export type OutputStatus = 'connected' | 'disconnected' | 'not-configured' | 'error';

export type OutputType = 'congregation' | 'secondary' | 'stage' | 'external' | 'ndi';
export type OutputMode = 'congregation' | 'duplicate' | 'independent' | 'stage';
export type OutputFitMode = 'contain' | 'cover' | 'fill';
export type OutputSizeMode = 'ratio' | 'pixels';
export type OutputOrientation = 'landscape' | 'portrait';

export interface OutputScreenConfig {
  id: string;
  name: string;
  type: OutputType;
  mode: OutputMode;
  displayId: number | null;
  enabled: boolean;
  sizeMode: OutputSizeMode;
  width: number; // physical ratio (e.g. 8, 10, 16, 4, 21) OR pixels (e.g. 1920)
  height: number; // physical ratio (e.g. 6, 7, 9, 3) OR pixels (e.g. 1080)
  orientation: OutputOrientation;
  fitMode: OutputFitMode;
  autoScale: boolean; // dynamically scale font size to output dimensions & verse length
  scaleMultiplier: number; // manual multiplier 0.6..1.6 (preserved when autoScale is false)
  alwaysOnTop: boolean;
  fullscreen: boolean;
  duplicateOfId?: string | null;
  independentScripture?: LiveOutputState['scripture'];
}

export type RemoteDetectionStatus = 'new' | 'pending' | 'approved' | 'rejected' | 'displayed';

export interface RemoteDetectionItem {
  id: string;
  reference: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translation: string;
  text: string;
  detectionType: DetectionType;
  confidence: number;
  reason: string;
  status: RemoteDetectionStatus;
  storyOrTopic?: string;
  detectedAt: string;
}

export interface NdiStatusInfo {
  status: OutputStatus;
  available: boolean;
  sdkDetected: boolean;
  nodeAddonInstalled: boolean;
  ffmpegNdiSupported: boolean;
  summary: string;
  installSteps: string[];
}

export interface StageNote {
  id: string;
  text: string;
  highlighted: boolean;
  completed: boolean;
  author: 'operator' | 'remote';
  updatedAt: string;
}

export interface StageTimerState {
  mode: 'countdown' | 'countup';
  durationSec: number; // configured target duration for countdown
  elapsedSec: number; // accumulated elapsed seconds when paused/stopped
  running: boolean;
  startedAtMs: number | null; // epoch ms when last started
  warn1Sec: number; // amber warning threshold remaining (default 300s = 5 min)
  warn2Sec: number; // red urgent threshold remaining (default 60s = 1 min)
}

export interface StageDisplayConfig {
  showClock: boolean;
  clockFormat: '12h' | '24h';
  showTimer: boolean;
  showCurrentRef: boolean;
  showCurrentText: boolean;
  showUpcoming: boolean;
  showNotes: boolean;
}

export interface StageDisplayState {
  config: StageDisplayConfig;
  timer: StageTimerState;
  notes: StageNote[];
  currentScripture: LiveOutputState['scripture'];
  upcomingScripture: {
    reference: string;
    translation: string;
    text: string;
  } | null;
  updatedAt: number;
}

export interface RemoteSyncSnapshot {
  translation: string;
  selected: LiveOutputState['scripture'];
  displayed: LiveOutputState['scripture'];
  projectionOn: boolean;
  screenOn: boolean;
  books: string[];
  searchResults?: BibleVerse[];
  searchQuery?: string;
  stageNotes?: StageNote[];
  aiDetections?: RemoteDetectionItem[];
  activeTopic?: string;
  operatorMode?: OperatorMode;
  favorites?: string[];
  projectorStatus?: {
    message: string;
    level: 'ok' | 'warning' | 'error';
    updatedAt: number;
  };
  updatedAt: number;
}

export type RemoteCommandType =
  | 'search'
  | 'select-verse'
  | 'display-scripture'
  | 'next-verse'
  | 'prev-verse'
  | 'next-chapter'
  | 'prev-chapter'
  | 'open-projector'
  | 'projection-on'
  | 'projection-off'
  | 'screen-on'
  | 'screen-off'
  | 'switch-translation'
  | 'stage-note-add'
  | 'stage-note-toggle'
  | 'stage-note-delete'
  | 'approve-detection'
  | 'reject-detection'
  | 'display-detection'
  | 'open-detection'
  | 'toggle-favorite'
  | 'request-state';

export interface RemoteCommand {
  cmdId: string;
  type: RemoteCommandType;
  query?: string;
  translation?: string;
  book?: string;
  chapter?: number;
  detectionId?: string;
  verseStart?: number;
  verseEnd?: number;
  noteId?: string;
  noteText?: string;
  noteHighlighted?: boolean;
}

export interface AppPreferences {
  defaultTranslation: string;
  activeThemeId: string;
  operatorMode: OperatorMode;
  autoDisplayThreshold: number;
  autoReturnEnabled: boolean;
  autoReturnSeconds: number; // 10 (default), 25, or custom (5-600)
  speechProvider: SpeechProviderId;
  selectedDeviceId: string;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  monitorEnabled: boolean;
  churchLabel: string;
  navBook: string;
  navChapter: number;
  navVerse: number;
}

export interface HistoryEntry {
  id: string;
  reference: string;
  translation: string;
  text: string;
  displayedAt: string;
}

export interface DesktopDisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  isPrimary: boolean;
}

export interface AiProviderStatus {
  hasDeepgramKey: boolean;
  hasOpenAiKey: boolean;
  openAiModel: string;
  mode: 'desktop-ipc' | 'local-server' | 'offline-only';
}

export interface ChurchFlowDesktopBridge {
  isDesktop: true;
  platform: string;
  version: string;
  getDisplays: () => Promise<DesktopDisplayInfo[]>;
  openProjector: (displayId?: number) => Promise<{ ok: boolean; displayId?: number }>;
  closeProjector: () => Promise<{ ok: boolean }>;
  openStage: (displayId?: number) => Promise<{ ok: boolean; displayId?: number }>;
  closeStage: () => Promise<{ ok: boolean }>;
  openOutput: (opts: {
    outputId: string;
    displayId?: number | null;
    route: 'output' | 'stage';
    fullscreen?: boolean;
    alwaysOnTop?: boolean;
    forceFullscreenPrimary?: boolean;
    name?: string;
  }) => Promise<{ ok: boolean; displayId?: number; outputId?: string }>;
  closeOutput: (outputId: string) => Promise<{ ok: boolean }>;
  setOutputVisible: (opts: {
    outputId: string;
    visible: boolean;
    fullscreen?: boolean;
    alwaysOnTop?: boolean;
  }) => Promise<{ ok: boolean }>;
  onDisplaysChanged: (cb: (displays: DesktopDisplayInfo[]) => void) => () => void;
  getLicenseState: () => Promise<{ accepted: boolean; text: string }>;
  acceptLicense: () => Promise<{ ok: boolean }>;
  sendLiveState: (state: LiveOutputState) => void;
  onLiveState: (cb: (state: LiveOutputState) => void) => () => void;
  getAiStatus: () => Promise<AiProviderStatus>;
  saveAiConfig: (cfg: {
    deepgramApiKey?: string;
    openAiApiKey?: string;
    openAiBaseUrl?: string;
    openAiModel?: string;
  }) => Promise<AiProviderStatus>;
  getDeepgramToken: () => Promise<{ apiKey?: string; error?: string }>;
  analyzeSemantic: (payload: {
    sentence: string;
    context: string[];
    availableBooks: string[];
  }) => Promise<{ suggestions: Array<{ reference: string; confidence: number; type: DetectionType; reason: string }> }>;
  getSystemAudioSources: () => Promise<Array<{ id: string; name: string }>>;
}

declare global {
  interface Window {
    churchflowDesktop?: ChurchFlowDesktopBridge;
  }
}
