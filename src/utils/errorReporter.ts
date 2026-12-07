/**
 * Centralized client-side error reporter & friendly user-facing error catalog.
 * Technical error details, stack traces, and student/user context are silently sent to
 * POST /api/report-error (emailed to the developer) while students only ever see calm,
 * friendly default messages.
 */

export interface ErrorReporterUserContext {
  username?: string;
  userEmail?: string;
  userId?: string;
  classLevel?: number;
  boardCode?: string;
  boardName?: string;
  languageName?: string;
  languageCode?: string;
  screen?: string;
}

export const FRIENDLY_ERRORS = {
  liveReply: 'Boli-Guru could not reply right now. Please try speaking or sending again.',
  voiceTranscribe: 'We could not catch your voice clearly. Tap the mic to try again or type below.',
  micUnavailable: 'Microphone is unavailable on this device. You can type your answer below.',
  micPermission: 'Please allow microphone access in your browser, or type your answer below.',
  textbookAnalyze: 'We could not read this textbook page right now. Please try again in a moment.',
  textbookPhotoRead: 'Could not open that photo. Please try taking or choosing another clear image.',
  textbookEvaluate: 'We could not check your answer right now. Please try again.',
  bookSync: 'Could not update textbooks right now. Your saved chapters are still ready below.',
  quizStart: 'Could not start the quiz right now. Please try again in a moment.',
  parentReport: 'Could not refresh the weekly report right now. Please try again shortly.',
  profileLoad: 'We could not load your learning profile right now. Please try again.',
  profileSave: 'We could not save your student profile right now. Please try again.',
  googleSignIn: 'Could not complete sign-in right now. Please try again.',
  general: 'Something did not work right now. Please try again in a moment.',
} as const;

let activeContext: ErrorReporterUserContext = {};
const recentClientErrorTimestamps = new Map<string, number>();
let globalHandlersInstalled = false;

export function setErrorReporterContext(next: ErrorReporterUserContext): void {
  activeContext = {
    ...activeContext,
    ...next,
  };
}

function serializeError(err: unknown): {technicalMessage: string; stack: string} {
  if (err instanceof Error) {
    return {
      technicalMessage: err.message || err.name || 'Error',
      stack: err.stack || '',
    };
  }
  if (typeof err === 'string') {
    return {technicalMessage: err, stack: ''};
  }
  try {
    return {technicalMessage: JSON.stringify(err), stack: ''};
  } catch {
    return {technicalMessage: String(err), stack: ''};
  }
}

export function reportClientError(params: {
  source: string;
  error: unknown;
  extra?: Record<string, unknown>;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const {technicalMessage, stack} = serializeError(params.error);
    const dedupKey = `${params.source}::${technicalMessage.slice(0, 140)}`;
    const now = Date.now();
    const lastSent = recentClientErrorTimestamps.get(dedupKey) || 0;
    if (now - lastSent < 15_000) return;
    recentClientErrorTimestamps.set(dedupKey, now);
    if (recentClientErrorTimestamps.size > 60) {
      const oldest = recentClientErrorTimestamps.keys().next().value;
      if (oldest) recentClientErrorTimestamps.delete(oldest);
    }

    const payload = {
      source: params.source,
      technicalMessage: technicalMessage.slice(0, 2000),
      stack: stack.slice(0, 4000),
      username: activeContext.username || 'Guest / Not Signed In',
      userEmail: activeContext.userEmail || '',
      userId: activeContext.userId || '',
      classLevel: activeContext.classLevel,
      boardCode: activeContext.boardCode || '',
      boardName: activeContext.boardName || '',
      languageName: activeContext.languageName || '',
      languageCode: activeContext.languageCode || '',
      screen: activeContext.screen || '',
      url: window.location?.href || '',
      userAgent: navigator.userAgent || '',
      extra: params.extra || {},
    };

    void fetch('/api/report-error', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Never surface telemetry network errors to the user
    });
  } catch {
    // Never throw from error reporter
  }
}

export function installGlobalErrorHandlers(): void {
  if (typeof window === 'undefined' || globalHandlersInstalled) return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    reportClientError({
      source: 'window.onerror',
      error: event.error || event.message || 'Unhandled window error',
      extra: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    reportClientError({
      source: 'window.unhandledrejection',
      error: event.reason || 'Unhandled promise rejection',
    });
  });
}
