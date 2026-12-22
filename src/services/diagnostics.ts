// Privacy-first in-session Diagnostics & Recognition Reliability Log.
// NEVER stores or transmits raw microphone audio recordings.

export interface DiagnosticLogEntry {
  id: string;
  timestamp: string;
  originalTranscript: string;
  correctedTranscript: string;
  detectedReference?: string;
  detectedCommand?: string;
  confidence?: number;
  outcome: 'executed' | 'suggested' | 'rejected' | 'error' | 'info';
  error?: string;
}

const MAX_LOG_ENTRIES = 60;
let entries: DiagnosticLogEntry[] = [];
let loggingEnabled = true;
const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) fn();
}

export function subscribeDiagnostics(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getDiagnosticLogs(): DiagnosticLogEntry[] {
  return entries;
}

export function isDiagnosticLoggingEnabled(): boolean {
  return loggingEnabled;
}

export function setDiagnosticLoggingEnabled(enabled: boolean): void {
  loggingEnabled = enabled;
  emit();
}

export function recordDiagnostic(entry: Omit<DiagnosticLogEntry, 'id' | 'timestamp'>): void {
  if (!loggingEnabled) return;
  const full: DiagnosticLogEntry = {
    ...entry,
    id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
  entries = [full, ...entries].slice(0, MAX_LOG_ENTRIES);
  emit();
}

export function clearDiagnosticLogs(): void {
  entries = [];
  emit();
}
