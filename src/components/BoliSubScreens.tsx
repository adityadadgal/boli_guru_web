import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  CloudDownload,
  Download,
  ExternalLink,
  Filter,
  Flame,
  GraduationCap,
  Landmark,
  Languages,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Pencil,
  PhoneOff,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Star,
  Trophy,
  Upload,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {ChangeEvent, useEffect, useMemo, useRef, useState} from 'react';
import {
  BoliLanguage,
  cannotExplainDetected,
  detectLanguageSwitchRequest,
  EducationBoard,
  findLanguageByCode,
  getLiveTopicStartersForClass,
  getQuizSubjectsForContext,
  howToReciteHeading,
  LIVE_QUICK_NUDGES,
  OfflineLessonRecord,
  QuizAttemptRecord,
  QuizDifficulty,
  QuizQuestion,
  StudentProfile,
  StudyInfoResult,
  StudySourceLink,
  TextbookAnalysisResult,
  TextbookChapter,
} from '../data/boliGuruData';
import {hashParentPin} from '../firebase';
import {FRIENDLY_ERRORS, reportClientError} from '../utils/errorReporter';
import {prepareImageForUpload} from '../utils/mediaCompat';
import teacherAvatarImg from '../assets/images/teacher_avatar.jpg';
import storyBannerImg from '../assets/images/story_banner.jpg';

function SubScreenHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <header className="border-b border-[var(--bg-border)]/70 bg-[var(--bg-cream)]/95 md:border-b-0 md:bg-transparent">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 md:pb-2 md:pt-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--bg-ink)] transition-colors hover:bg-black/5 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-bold leading-tight text-[var(--bg-ink)] sm:text-2xl">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs font-bold text-[#00796B]">{subtitle}</p>
            )}
          </div>
        </div>
        {rightSlot}
      </div>
    </header>
  );
}

function InlineAlert({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2 rounded-2xl border border-[#C62828]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs font-bold text-[#8C1D18]">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="shrink-0 rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ==================== 1. TALK LIVE WITH BOLI-GURU ==================== */
interface ChatMessage {
  id: string;
  role: 'teacher' | 'student';
  text: string;
  photoPreview?: string;
}

export function LiveVoiceView({
  profile,
  language,
  board,
  initialTopicHint,
  isSpeaking,
  isLoadingSpeech,
  isListening,
  isTranscribing,
  sttSupported,
  interimTranscript,
  recognitionError,
  audioLevels,
  onClearRecognitionError,
  onOpenLanguagePicker,
  onOpenBoardPicker,
  onChangeClassLevel,
  onSwitchLanguage,
  onSpeak,
  onStopSpeaking,
  onStartListening,
  onStopListening,
  onCompleteSession,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  initialTopicHint?: string;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  interimTranscript: string;
  recognitionError: string | null;
  audioLevels: number[];
  onClearRecognitionError: () => void;
  onOpenLanguagePicker: () => void;
  onOpenBoardPicker: () => void;
  onChangeClassLevel: (cls: number) => void;
  onSwitchLanguage: (langCode: string) => void;
  onSpeak: (
    text: string,
    bcp47?: string,
    languageName?: string,
    onEnd?: () => void,
    opts?: {autoStart?: boolean},
  ) => void;
  onStopSpeaking: () => void;
  onStartListening: (
    onFinal: (spoken: string) => void,
    opts?: {silentOnNoSpeech?: boolean},
  ) => void;
  onStopListening: () => void;
  onCompleteSession: (title: string, spokenText: string, storyText?: string) => void;
  onBack: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'intro-1',
      role: 'teacher',
      text: language.liveIntro(profile.childName, profile.classLevel, board.shortName),
    },
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isLiveActive, setIsLiveActive] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [promptBookPhoto, setPromptBookPhoto] = useState(false);
  const [langSwitchedNotice, setLangSwitchedNotice] = useState<string | null>(null);
  const [filterSwitchedNotice, setFilterSwitchedNotice] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const topicHandledRef = useRef<string>('');
  const hasAutoStartedRef = useRef(false);
  const prevFilterKeyRef = useRef(`${profile.classLevel}::${board.code}`);
  const nextTurnTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const isLiveActiveRef = useRef(true);
  const isSendingRef = useRef(false);
  const startListeningRef = useRef(onStartListening);
  const sendMessageRef = useRef<
    (rawText: string, photoOpts?: {base64: string; mimeType: string; previewUrl: string}) => Promise<void>
  >(async () => {});

  const classTopicStarters = useMemo(
    () => getLiveTopicStartersForClass(profile.classLevel, board),
    [board, profile.classLevel],
  );

  useEffect(() => {
    isLiveActiveRef.current = isLiveActive;
  }, [isLiveActive]);

  useEffect(() => {
    startListeningRef.current = onStartListening;
  }, [onStartListening]);

  // Properly handle React StrictMode mount/unmount cycles without leaving stale refs or dangling timers
  useEffect(() => {
    isMountedRef.current = true;
    isLiveActiveRef.current = isLiveActive;
    return () => {
      isMountedRef.current = false;
      isLiveActiveRef.current = false;
      hasAutoStartedRef.current = false;
      if (nextTurnTimerRef.current !== null) {
        window.clearTimeout(nextTurnTimerRef.current);
        nextTurnTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep conversation cleanly aligned whenever the Class or Board filter changes
  useEffect(() => {
    const nextKey = `${profile.classLevel}::${board.code}`;
    if (prevFilterKeyRef.current !== nextKey) {
      prevFilterKeyRef.current = nextKey;
      setFilterSwitchedNotice(
        `Filter updated: Class ${profile.classLevel} • ${board.shortName} (${board.authority})`,
      );
      setMessages([
        {
          id: 'intro-1',
          role: 'teacher',
          text: language.liveIntro(profile.childName, profile.classLevel, board.shortName),
        },
      ]);
      return;
    }

    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'intro-1') {
        return [
          {
            id: 'intro-1',
            role: 'teacher',
            text: language.liveIntro(profile.childName, profile.classLevel, board.shortName),
          },
        ];
      }
      return prev;
    });
  }, [board.authority, board.code, board.shortName, language, profile.childName, profile.classLevel]);

  useEffect(() => {
    listRef.current?.scrollTo({top: listRef.current.scrollHeight, behavior: 'smooth'});
  }, [messages, isThinking, interimTranscript]);

  const beginNextListeningTurn = () => {
    if (!isMountedRef.current || !isLiveActiveRef.current || !sttSupported) return;
    if (nextTurnTimerRef.current !== null) {
      window.clearTimeout(nextTurnTimerRef.current);
    }
    nextTurnTimerRef.current = window.setTimeout(() => {
      nextTurnTimerRef.current = null;
      if (!isMountedRef.current || !isLiveActiveRef.current) return;
      startListeningRef.current(
        (spoken) => {
          void sendMessageRef.current(spoken);
        },
        {silentOnNoSpeech: true},
      );
    }, 320);
  };

  const sendMessage = async (
    rawText: string,
    photoOpts?: {base64: string; mimeType: string; previewUrl: string},
  ) => {
    const clean = rawText.trim();
    if ((!clean && !photoOpts) || isSendingRef.current || isThinking) return;
    isSendingRef.current = true;

    if (nextTurnTimerRef.current !== null) {
      window.clearTimeout(nextTurnTimerRef.current);
      nextTurnTimerRef.current = null;
    }

    onStopSpeaking();
    onStopListening();
    setApiError(null);
    setLangSwitchedNotice(null);
    setFilterSwitchedNotice(null);
    onClearRecognitionError();

    // Voice-triggered language switching (exact LanguageRegistry.kt behavior)
    let activeLang = language;
    if (clean) {
      const requestedLang = detectLanguageSwitchRequest(clean);
      if (requestedLang && requestedLang.code !== language.code) {
        activeLang = requestedLang;
        onSwitchLanguage(requestedLang.code);
        setLangSwitchedNotice(`Switched to ${requestedLang.nativeName} (${requestedLang.englishName})`);
      }
      if (cannotExplainDetected(clean)) {
        setPromptBookPhoto(true);
      }
    }

    const studentMsg: ChatMessage = {
      id: `s-${Date.now()}`,
      role: 'student',
      text: clean || 'Showed a textbook page photo',
      photoPreview: photoOpts?.previewUrl,
    };
    const prevHistory = messages.slice(-6).map((m) => ({role: m.role, text: m.text}));
    setMessages((prev) => [...prev, studentMsg]);
    setInput('');
    setIsThinking(true);

    try {
      const resp = await fetch('/api/tutor', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: clean,
          history: prevHistory,
          imageBase64: photoOpts?.base64 || null,
          mimeType: photoOpts?.mimeType || 'image/jpeg',
          childName: profile.childName,
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          languageName: activeLang.englishName,
          languageNative: activeLang.nativeName,
        }),
      });

      const data = (await resp.json()) as {reply?: string; error?: string};
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach Boli-Guru teacher. Please try again.');
      }

      if (!isMountedRef.current) return;
      const reply = data.reply.trim();
      setMessages((prev) => [...prev, {id: `t-${Date.now()}`, role: 'teacher', text: reply}]);
      onSpeak(reply, activeLang.bcp47, activeLang.englishName, () => {
        beginNextListeningTurn();
      });
      onCompleteSession((clean || 'Textbook Page Chat').slice(0, 42), reply);
      if (photoOpts) setPromptBookPhoto(false);
    } catch (err) {
      reportClientError({
        source: 'LiveVoiceView.sendMessage',
        error: err,
        extra: {hasPhoto: Boolean(photoOpts), language: activeLang.englishName},
      });
      if (isMountedRef.current) {
        setApiError(FRIENDLY_ERRORS.liveReply);
      }
    } finally {
      isSendingRef.current = false;
      if (isMountedRef.current) {
        setIsThinking(false);
      }
    }
  };

  sendMessageRef.current = sendMessage;

  // Auto-start Live Voice Assistant smoothly on screen open without false autoplay/mic alerts
  useEffect(() => {
    const hint = (initialTopicHint || '').trim();
    if (hint) {
      if (topicHandledRef.current !== hint) {
        topicHandledRef.current = hint;
        hasAutoStartedRef.current = true;
        void sendMessageRef.current(hint);
      }
      return;
    }

    if (hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    const introText = language.liveIntro(profile.childName, profile.classLevel, board.shortName);
    onSpeak(
      introText,
      language.bcp47,
      language.englishName,
      () => {
        beginNextListeningTurn();
      },
      {autoStart: true},
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopicHint]);

  const handleToggleLiveAssistant = () => {
    if (nextTurnTimerRef.current !== null) {
      window.clearTimeout(nextTurnTimerRef.current);
      nextTurnTimerRef.current = null;
    }

    const isBusyNow =
      isLiveActive && (isListening || isSpeaking || isLoadingSpeech || isThinking || isTranscribing);

    if (isBusyNow) {
      isLiveActiveRef.current = false;
      setIsLiveActive(false);
      onStopSpeaking();
      onStopListening();
      return;
    }

    // Explicit user gesture: unlock mic and start listening immediately
    isLiveActiveRef.current = true;
    setIsLiveActive(true);
    setApiError(null);
    onClearRecognitionError();
    onStopSpeaking();
    if (sttSupported) {
      startListeningRef.current(
        (spoken) => {
          void sendMessageRef.current(spoken);
        },
        {silentOnNoSpeech: false},
      );
    }
  };

  const handleInlinePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void prepareImageForUpload(file)
      .then((prepared) => {
        if (prepared.base64) {
          void sendMessage(input.trim(), prepared);
        }
      })
      .catch((err) => {
        reportClientError({source: 'LiveVoiceView.handleInlinePhoto', error: err});
        setApiError(FRIENDLY_ERRORS.textbookPhotoRead);
      });
  };

  const hasStartedChat = messages.length > 1;
  const lastTeacherMsg = [...messages].reverse().find((m) => m.role === 'teacher')?.text || '';
  const isActivelyRunning =
    isLiveActive && (isListening || isSpeaking || isLoadingSpeech || isThinking || isTranscribing);

  const liveStatusText = isSpeaking
    ? 'Boli-Guru is speaking...'
    : isLoadingSpeech
      ? 'Preparing voice...'
      : isListening
        ? 'Listening to you...'
        : isTranscribing
          ? 'Understanding your voice...'
          : isThinking
            ? 'Boli-Guru is thinking...'
            : isLiveActive
              ? 'Tap mic to speak'
              : 'Live Assistant paused';

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="Talk Live with Boli-Guru"
        subtitle={`${liveStatusText} • Class ${profile.classLevel} (${board.shortName})`}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={onOpenLanguagePicker}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E65100]/35 bg-[var(--bg-surface)] px-3 py-1 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-[#E65100]" aria-hidden="true" />
            <span>{language.nativeName}</span>
          </button>
        }
      />

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 px-4 pb-[calc(env(safe-area-inset-bottom)+4.5rem)] pt-2 sm:px-6 md:pb-8 lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-8">
        {/* Left Column on Desktop: Teacher Presence + Active Class/Board Filter + Live Mic + Quick Starters */}
        <div className="flex flex-col gap-3.5 lg:col-span-4 lg:sticky lg:top-28">
          {/* Friendly Teacher Card */}
          <div className="flex items-center gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-3.5 sm:p-4">
            <div
              className={`h-15 w-15 shrink-0 overflow-hidden rounded-full border-[3px] ${
                isListening
                  ? 'border-[#00796B] ring-4 ring-[#00796B]/20'
                  : 'border-[#FFE5CC]'
              } ${isSpeaking ? 'boli-speaking-ring' : ''}`}
            >
              <img
                src={teacherAvatarImg}
                alt="Boli-Guru Teacher"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-bold text-[#E65100] sm:text-lg">
                Boli-Guru Teacher
              </h3>
              <p className="truncate text-xs font-semibold text-[#00796B]">{liveStatusText}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                onSpeak(lastTeacherMsg, language.bcp47, language.englishName, () => {
                  beginNextListeningTurn();
                })
              }
              aria-label="Replay teacher voice"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#E65100] hover:bg-[#FFE5CC]/50 cursor-pointer"
            >
              {isLoadingSpeech ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Always-On Conversation Curriculum Filter Card (Class + Board) */}
          <div className="flex flex-col gap-2.5 rounded-[22px] border border-[#00796B]/25 bg-[var(--bg-peacock-container)]/50 p-3.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#00796B]">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                Live Conversation Filter
              </span>
              <span className="text-[10.5px] normal-case text-[#00796B]/85">{board.authority}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E65100]/35 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--bg-ink)]">
                <GraduationCap className="h-3.5 w-3.5 text-[#E65100]" aria-hidden="true" />
                <select
                  aria-label="Live tutor class filter"
                  value={profile.classLevel}
                  onChange={(e) => onChangeClassLevel(Number(e.target.value))}
                  className="bg-transparent font-extrabold text-[var(--bg-ink)] outline-none cursor-pointer"
                >
                  {[1, 2, 3, 4, 5].map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={onOpenBoardPicker}
                className="inline-flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[#00796B]/35 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-extrabold text-[#00796B] transition-colors hover:bg-[var(--bg-peacock-container)] cursor-pointer"
              >
                <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{board.shortName}</span>
              </button>
            </div>
          </div>

          {filterSwitchedNotice && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-peacock-container)] px-3.5 py-2 text-xs font-bold text-[var(--bg-on-peacock-container)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00796B]" aria-hidden="true" />
              <span>{filterSwitchedNotice}</span>
            </div>
          )}

          {language.testingStatus !== 'VERIFIED' && (
            <div className="rounded-2xl border border-amber-500/30 bg-[var(--bg-turmeric-container)] px-3.5 py-2 text-[11px] font-semibold text-[var(--bg-on-turmeric-container)]">
              {language.limitationNoticeNative}
            </div>
          )}

          {langSwitchedNotice && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#2E7D32]/30 bg-[var(--bg-banyan-container)] px-3.5 py-2 text-xs font-bold text-[var(--bg-on-banyan-container)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
              <span>{langSwitchedNotice}</span>
            </div>
          )}

          {/* Hands-Free Live Assistant Circular Control (shown in left panel on lg+) */}
          <div className="hidden flex-col items-center gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] px-5 py-6 lg:flex">
            <button
              type="button"
              disabled={!sttSupported && !isActivelyRunning}
              onClick={handleToggleLiveAssistant}
              aria-label={isActivelyRunning ? 'Pause Live Assistant' : 'Start Live Assistant'}
              className={`grid h-22 w-22 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 disabled:opacity-50 cursor-pointer ${
                isActivelyRunning
                  ? 'bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] ring-8 ring-[#D32F2F]/15'
                  : 'bg-gradient-to-br from-[#00897B] to-[#00695C] ring-8 ring-[#00796B]/15'
              }`}
            >
              {isActivelyRunning ? (
                <PhoneOff className="h-8 w-8" aria-hidden="true" />
              ) : (
                <Mic className="h-8 w-8" aria-hidden="true" />
              )}
            </button>
            <p className="text-center text-xs font-bold text-[var(--bg-muted)]">
              {isListening
                ? 'Speak now — pause or tap red button to send'
                : isActivelyRunning
                  ? 'Tap red button anytime to pause'
                  : sttSupported
                    ? 'Tap mic to speak with Boli-Guru'
                    : 'Voice mic unavailable — type in the chat'}
            </p>
            {isListening && (
              <div
                aria-label="Microphone listening"
                className="flex h-11 w-full items-end justify-center gap-1 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-peacock-container)] px-4 py-2"
              >
                {audioLevels.slice(0, 16).map((lv, idx) => (
                  <div
                    key={idx}
                    className="w-1.5 rounded-full bg-[#00796B] transition-transform duration-100"
                    style={{
                      height: '100%',
                      transform: `scaleY(${Math.max(0.18, lv)})`,
                      transformOrigin: 'bottom',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Topic Starters / Quick Nudges on Desktop */}
          <div className="hidden flex-col gap-2 rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 lg:flex">
            <div className="text-xs font-extrabold text-[var(--bg-muted)]">
              {hasStartedChat ? 'Quick Replies' : `Class ${profile.classLevel} Starters`}
            </div>
            <div className="flex flex-wrap gap-2">
              {(hasStartedChat ? LIVE_QUICK_NUDGES : classTopicStarters).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isThinking}
                  onClick={() => void sendMessage(chip)}
                  className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3 py-1.5 text-left text-xs font-bold text-[var(--bg-ink)] transition-colors hover:border-[#00796B] hover:bg-[var(--bg-peacock-container)] disabled:opacity-50 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column on Desktop: Live Conversation Thread + Composer */}
        <div className="flex flex-col gap-3.5 lg:col-span-8">
          {/* Conversation Bubbles */}
          <div
            ref={listRef}
            className="flex min-h-[220px] max-h-[340px] flex-1 flex-col gap-3 overflow-y-auto rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:min-h-[320px] sm:max-h-[420px] lg:min-h-[440px] lg:max-h-[520px] lg:p-5"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] rounded-[18px] px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] sm:text-[15px] ${
                  m.role === 'teacher'
                    ? 'self-start border border-[var(--bg-border)] bg-[var(--bg-cream)] text-[var(--bg-ink)]'
                    : 'self-end bg-[#E65100] text-white'
                }`}
              >
                {m.photoPreview && (
                  <img
                    src={m.photoPreview}
                    alt="Shared textbook page"
                    className="mb-2 max-h-36 w-full rounded-xl object-cover"
                  />
                )}
                <div>{m.text}</div>
              </div>
            ))}
            {interimTranscript && (
              <div className="self-end rounded-[18px] bg-[#E65100]/75 px-3.5 py-2 text-xs italic text-white">
                {interimTranscript}...
              </div>
            )}
            {isTranscribing && (
              <div className="inline-flex items-center gap-2 self-end rounded-[18px] bg-[#00796B] px-3.5 py-2 text-xs font-bold text-white">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Understanding your voice...</span>
              </div>
            )}
            {isThinking && (
              <div className="inline-flex items-center gap-2 self-start rounded-[18px] border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-2.5 text-xs font-bold text-[#E65100]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Boli-Guru is replying...</span>
              </div>
            )}
          </div>

          {/* Inline Book Photo Prompt */}
          {promptBookPhoto && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E65100]/35 bg-[var(--bg-marigold-container)] px-4 py-3">
              <div className="text-xs font-bold text-[var(--bg-on-marigold-container)] sm:text-sm">
                Can&apos;t remember? Show a photo of your book page right here!
              </div>
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#E65100] px-3.5 py-2 text-xs font-extrabold text-white">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Show Book</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleInlinePhoto}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Mobile/Tablet Topic Starters Strip */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
            {(hasStartedChat ? LIVE_QUICK_NUDGES : classTopicStarters).map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isThinking}
                onClick={() => void sendMessage(chip)}
                className="shrink-0 rounded-full border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--bg-ink)] transition-colors hover:border-[#00796B] hover:bg-[var(--bg-peacock-container)] disabled:opacity-50 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {recognitionError && (
            <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
          )}
          {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

          {/* Live Acoustic Waveform on Mobile/Tablet */}
          {isListening && (
            <div
              aria-label="Microphone listening"
              className="flex h-11 items-end justify-center gap-1 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-peacock-container)] px-4 py-2 lg:hidden"
            >
              {audioLevels.slice(0, 16).map((lv, idx) => (
                <div
                  key={idx}
                  className="w-1.5 rounded-full bg-[#00796B] transition-transform duration-100"
                  style={{
                    height: '100%',
                    transform: `scaleY(${Math.max(0.18, lv)})`,
                    transformOrigin: 'bottom',
                  }}
                />
              ))}
            </div>
          )}

          {/* Controls Card: Mobile shows big Mic + Composer; Desktop shows clean Composer Bar */}
          <div className="flex flex-col items-center gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] px-4 py-4">
            <div className="flex flex-col items-center gap-1.5 lg:hidden">
              <button
                type="button"
                disabled={!sttSupported && !isActivelyRunning}
                onClick={handleToggleLiveAssistant}
                aria-label={isActivelyRunning ? 'Pause Live Assistant' : 'Start Live Assistant'}
                className={`grid h-[78px] w-[78px] place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 disabled:opacity-50 cursor-pointer ${
                  isActivelyRunning
                    ? 'bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] ring-8 ring-[#D32F2F]/15'
                    : 'bg-gradient-to-br from-[#00897B] to-[#00695C] ring-8 ring-[#00796B]/15'
                }`}
              >
                {isActivelyRunning ? (
                  <PhoneOff className="h-8 w-8" aria-hidden="true" />
                ) : (
                  <Mic className="h-8 w-8" aria-hidden="true" />
                )}
              </button>
              <p className="text-center text-xs font-bold text-[var(--bg-muted)]">
                {isListening
                  ? 'Speak now — pause or tap red button to send'
                  : isActivelyRunning
                    ? 'Tap red button anytime to pause'
                    : sttSupported
                      ? 'Tap mic to resume Live Assistant'
                      : 'Voice mic unavailable — type below'}
              </p>
            </div>

            {/* Text + Book Photo Composer Row */}
            <div className="flex w-full items-center gap-2">
              <input
                type="text"
                value={input}
                disabled={isThinking}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void sendMessage(input);
                }}
                placeholder="Type your question or answer here..."
                className="flex-1 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-4 py-3 text-sm text-[var(--bg-ink)] placeholder:text-[var(--bg-muted)] disabled:opacity-60"
              />
              <label
                title="Show textbook page photo"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border border-[#E65100]/35 bg-[var(--bg-marigold-container)] text-[#E65100]"
              >
                <Camera className="h-4.5 w-4.5" aria-hidden="true" />
                <input
                  type="file"
                  accept="image/*"
                  disabled={isThinking}
                  onChange={handleInlinePhoto}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                disabled={!input.trim() || isThinking}
                onClick={() => void sendMessage(input)}
                aria-label="Send message"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#E65100] text-white transition-colors disabled:opacity-45 cursor-pointer"
              >
                {isThinking ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. TAKE A TEXTBOOK PHOTO (Exact TextbookCameraScreen.kt) ==================== */
export function TextbookPhotoView({
  profile,
  language,
  board,
  syncedChapters,
  isSyncingBooks,
  isLoadingSpeech,
  isListening,
  isTranscribing,
  sttSupported,
  recognitionError,
  onClearRecognitionError,
  onSpeak,
  onStartListening,
  onStopListening,
  onSaveLesson,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  syncedChapters: TextbookChapter[];
  isSyncingBooks: boolean;
  isLoadingSpeech: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  recognitionError: string | null;
  onClearRecognitionError: () => void;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onStartListening: (onFinal: (spoken: string) => void) => void;
  onStopListening: () => void;
  onSaveLesson: (title: string, spokenText: string, storyText?: string) => void;
  onBack: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [topic, setTopic] = useState('');
  const [result, setResult] = useState<TextbookAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<0 | 1 | 2>(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Google Search Study Info (Priority #1 in TextbookCameraScreen.kt)
  const [studyInfo, setStudyInfo] = useState<StudyInfoResult | null>(null);
  const [isLoadingStudyInfo, setIsLoadingStudyInfo] = useState(false);

  // Quiz tab oral answer evaluation
  const [activeQuizIdx, setActiveQuizIdx] = useState<number | null>(null);
  const [typedQuizAnswers, setTypedQuizAnswers] = useState<Record<number, string>>({});
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalFeedback, setEvalFeedback] = useState<{
    questionIdx: number;
    result: string;
    feedback: string;
    gentleExplanation: string;
  } | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setApiError(null);
    setRotationDeg(0);
    setResult(null);
    setStudyInfo(null);
    setEvalFeedback(null);
    void prepareImageForUpload(file)
      .then((prepared) => {
        setPreviewUrl(prepared.previewUrl);
        setImageBase64(prepared.base64 || null);
        setImageMimeType(prepared.mimeType);
      })
      .catch((err) => {
        reportClientError({source: 'TextbookPhotoView.handleFileChange', error: err});
        setApiError(FRIENDLY_ERRORS.textbookPhotoRead);
      });
  };

  const fetchStudyInfo = async (detectedTopic: string) => {
    setIsLoadingStudyInfo(true);
    try {
      const resp = await fetch('/api/textbook/study-info', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: detectedTopic,
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {studyInfo?: StudyInfoResult};
        if (data.studyInfo) {
          setStudyInfo(data.studyInfo);
        }
      }
    } catch {
      // Optional enrichment; main lesson stays intact
    } finally {
      setIsLoadingStudyInfo(false);
    }
  };

  const lastAnalyzedFilterRef = useRef<string>('');
  const activeFilterSignature = `${board.code}::${profile.classLevel}::${language.code}`;

  const handleExplain = async (topicOverride?: string) => {
    if (isAnalyzing) return;
    const cleanTopic = (topicOverride !== undefined ? topicOverride : topic).trim();
    if (!imageBase64 && !cleanTopic) {
      setApiError('Please choose a textbook photo or enter a poem/chapter name first.');
      return;
    }

    setApiError(null);
    setIsAnalyzing(true);
    setResult(null);
    setStudyInfo(null);
    setEvalFeedback(null);
    setActiveTab(0);
    lastAnalyzedFilterRef.current = activeFilterSignature;

    try {
      const resp = await fetch('/api/textbook', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: cleanTopic,
          imageBase64,
          mimeType: imageMimeType,
          childName: profile.childName,
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          languageName: language.englishName,
          languageNative: language.nativeName,
          languageCode: language.code,
        }),
      });

      const data = (await resp.json()) as {result?: TextbookAnalysisResult; error?: string};
      if (!resp.ok || !data.result) {
        throw new Error(data.error || 'Could not analyze the textbook page.');
      }

      const parsed = data.result;
      setResult(parsed);

      if (parsed.imageReadable) {
        const voiceOver = [parsed.spokenGreeting, parsed.howToSayIt, parsed.explanation]
          .filter(Boolean)
          .join(' ');
        onSpeak(voiceOver, language.bcp47, language.englishName);
        onSaveLesson(parsed.detectedTopic || cleanTopic || 'Textbook Lesson', voiceOver, parsed.story);
        // Stagger optional Google Study Info fetch slightly so TTS and Search Grounding don't burst together
        window.setTimeout(() => {
          void fetchStudyInfo(parsed.detectedTopic || cleanTopic);
        }, 900);
      }
    } catch (err) {
      reportClientError({
        source: 'TextbookPhotoView.handleExplain',
        error: err,
        extra: {hasImage: Boolean(imageBase64), topic: cleanTopic},
      });
      setApiError(FRIENDLY_ERRORS.textbookAnalyze);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Whenever the student switches Class, Education Board, or Language while viewing an explanation,
  // clear the mismatched result and automatically re-explain strictly for the new Class + Board + Language.
  useEffect(() => {
    if (!lastAnalyzedFilterRef.current || lastAnalyzedFilterRef.current === activeFilterSignature) {
      return;
    }
    if (result && (imageBase64 || topic.trim())) {
      void handleExplain();
    } else {
      setResult(null);
      setStudyInfo(null);
      setEvalFeedback(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilterSignature]);

  const evaluateQuizAnswer = async (questionIdx: number, question: string, answer: string) => {
    const cleanAns = answer.trim();
    if (!cleanAns || isEvaluating) return;
    setIsEvaluating(true);
    setActiveQuizIdx(questionIdx);
    setApiError(null);

    try {
      const resp = await fetch('/api/textbook/evaluate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question,
          answer: cleanAns,
          contextSummary: result?.extractedTextSummary || result?.explanation || topic,
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });
      const data = (await resp.json()) as {
        evaluation?: {result: string; feedback: string; gentleExplanation: string};
        error?: string;
      };
      if (!resp.ok || !data.evaluation) {
        throw new Error(data.error || 'Could not check your answer.');
      }
      setEvalFeedback({
        questionIdx,
        ...data.evaluation,
      });
      onSpeak(
        `${data.evaluation.feedback} ${data.evaluation.gentleExplanation}`,
        language.bcp47,
        language.englishName,
      );
    } catch (err) {
      reportClientError({source: 'TextbookPhotoView.evaluateQuizAnswer', error: err});
      setApiError(FRIENDLY_ERRORS.textbookEvaluate);
    } finally {
      setIsEvaluating(false);
    }
  };

  const detectedLang = result ? findLanguageByCode(result.detectedLanguageCode) : language;

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="Textbook Photo Lesson"
        subtitle={`Class ${profile.classLevel} • ${board.shortName}`}
        onBack={onBack}
      />

      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-5 px-4 pb-10 pt-2 sm:px-6 lg:grid-cols-12 lg:gap-6 lg:px-8">
        <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5 sm:p-5 lg:sticky lg:top-28 lg:col-span-5">
          <div className="relative flex h-48 w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-black/5 sm:h-56">
            <img
              src={previewUrl || storyBannerImg}
              alt="Textbook page preview"
              referrerPolicy="no-referrer"
              style={{transform: `rotate(${rotationDeg}deg)`}}
              className="h-full w-full object-contain transition-transform duration-200"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--bg-ink)]">
                Snap or Upload Book Page
              </h3>
              <p className="text-xs text-[var(--bg-muted)]">
                Class {profile.classLevel} · {board.shortName} · {language.nativeName}
              </p>
            </div>
            {previewUrl && (
              <button
                type="button"
                onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3 py-2 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#00796B]" aria-hidden="true" />
                <span>Rotate</span>
              </button>
            )}
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E65100]/50 bg-[var(--bg-marigold-container)]/50 px-4 py-3 text-xs font-extrabold text-[var(--bg-on-marigold-container)]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{previewUrl ? 'Change Book Photo' : 'Choose or Capture Book Photo'}</span>
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </label>

          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleExplain();
            }}
            placeholder={`Optional: Class ${profile.classLevel} (${board.shortName}) poem or chapter`}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
          />

          {/* Background-checked Class + Board + Language syllabus quick picks */}
          <div className="flex flex-col gap-1.5 rounded-2xl border border-[#00796B]/20 bg-[var(--bg-peacock-container)]/40 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#00796B]">
              <span>
                Verified Syllabus: Class {profile.classLevel} · {board.authority}
              </span>
              {isSyncingBooks && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
            </div>
            {syncedChapters.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {syncedChapters.slice(0, 3).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setTopic(ch.title);
                      void handleExplain(ch.title);
                    }}
                    className="max-w-full truncate rounded-lg border border-[#00796B]/30 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--bg-ink)] hover:border-[#00796B] cursor-pointer"
                  >
                    {ch.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => void handleExplain()}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#00796B] px-4 text-sm font-extrabold text-white disabled:opacity-60 cursor-pointer"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isAnalyzing
                ? `Explaining for Class ${profile.classLevel} (${board.shortName})...`
                : `Teach Me in ${language.nativeName}`}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {!result && (
            <div className="hidden flex-col gap-4 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-6 lg:flex">
              <div className="flex items-center gap-3.5">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-[3px] border-[#FFE5CC]">
                  <img
                    src={teacherAvatarImg}
                    alt="Boli-Guru Teacher"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#E65100]">
                    How Textbook Photo Works
                  </h3>
                  <p className="text-sm text-[var(--bg-muted)]">
                    Upload any Class {profile.classLevel} ({board.shortName}) page or type a chapter name
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3.5 pt-1">
                <div className="rounded-2xl bg-[var(--bg-marigold-container)]/55 p-4">
                  <div className="font-display text-base font-bold text-[#E65100]">1. Explain</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--bg-on-marigold-container)]">
                    Warm spoken teacher voice-over and simple recitation guide in {language.nativeName}.
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-peacock-container)]/55 p-4">
                  <div className="font-display text-base font-bold text-[#00796B]">2. Story</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--bg-on-peacock-container)]">
                    A relatable Indian story bringing the poem or chapter to life for young learners.
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--bg-berry-container)]/55 p-4">
                  <div className="font-display text-base font-bold text-[#8E24AA]">3. Oral Quiz</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--bg-on-berry-container)]">
                    3 interactive questions where {profile.childName} can speak or type answers for gentle feedback.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Unreadable Photo Guidance (TextbookCameraScreen.kt) */}
          {result && !result.imageReadable && (
          <div className="flex flex-col gap-2.5 rounded-[22px] border border-amber-500/40 bg-[var(--bg-turmeric-container)] p-4">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[#E65100]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <span>Photo is a bit blurry</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--bg-on-turmeric-container)]">
              {result.guidanceIfUnreadable ||
                'Please hold steady over the page in bright light and upload another clear photo.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setPreviewUrl(null);
                setImageBase64(null);
                setResult(null);
              }}
              className="self-start rounded-xl bg-[#E65100] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
            >
              Take Another Photo
            </button>
          </div>
        )}

        {/* Voice-Over + Google Study Info + 3-Tab Explain/Story/Quiz */}
        {result && result.imageReadable && (
          <>
            {/* VOICE-OVER Card */}
            <div className="flex flex-col gap-2.5 rounded-[22px] border border-[#E65100]/30 bg-[var(--bg-marigold-container)] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#E65100]">
                    VOICE-OVER • {detectedLang.nativeName} • {result.contentType}
                  </div>
                  <h4 className="font-display text-base font-bold text-[#4A1900]">
                    {howToReciteHeading(detectedLang, result.contentType)}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onSpeak(
                      `${result.howToSayIt} ${result.explanation}`.trim(),
                      language.bcp47,
                      language.englishName,
                    )
                  }
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#E65100] px-3.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  {isLoadingSpeech ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Listen</span>
                </button>
              </div>
              {result.howToSayIt && (
                <p className="text-xs leading-relaxed font-semibold text-[#4A1900]">
                  {result.howToSayIt}
                </p>
              )}
            </div>

            {/* Priority #1: Google Study Info (Class + Board) */}
            {isLoadingStudyInfo && (
              <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-peacock-container)] px-4 py-3 text-xs font-bold text-[#00796B]">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>
                  Searching Google Study Info for Class {profile.classLevel} ({board.shortName})...
                </span>
              </div>
            )}

            {studyInfo && !isLoadingStudyInfo && (
              <div className="flex flex-col gap-2 rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs font-extrabold text-[#8E24AA]">
                  Google Study Info (Class {profile.classLevel} • {board.shortName})
                </div>
                {studyInfo.studySummary && (
                  <p className="text-xs leading-relaxed text-[var(--bg-ink)]">
                    {studyInfo.studySummary}
                  </p>
                )}
                {studyInfo.sources.length > 0 && (
                  <div className="mt-1 flex flex-col gap-1.5">
                    {studyInfo.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3 py-2 text-xs font-bold text-[#00796B] hover:bg-[var(--bg-peacock-container)]"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3-Tab Card: Explain | Story | Quiz (matches TextbookCameraScreen.kt) */}
            <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate font-display text-lg font-bold text-[var(--bg-ink)]">
                  {result.detectedTopic}
                </h3>
                <button
                  type="button"
                  aria-label="Listen to active tab"
                  onClick={() => {
                    const spoken =
                      activeTab === 1
                        ? result.story
                        : activeTab === 2
                          ? result.quizQuestions[0] || ''
                          : `${result.spokenGreeting} ${result.explanation}`;
                    onSpeak(spoken, language.bcp47, language.englishName);
                  }}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#E65100] hover:bg-[#FFE5CC]/60 cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--bg-cream)] p-1">
                {(['Explain', 'Story', 'Quiz'] as const).map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveTab(idx as 0 | 1 | 2)}
                    className={`rounded-xl py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                      activeTab === idx
                        ? 'bg-[#E65100] text-white shadow-xs'
                        : 'text-[var(--bg-muted)] hover:text-[var(--bg-ink)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {activeTab === 0 && (
                <div className="flex flex-col gap-2.5">
                  {result.spokenGreeting && (
                    <p className="font-display text-base font-bold text-[#E65100]">
                      {result.spokenGreeting}
                    </p>
                  )}
                  <p className="text-sm leading-relaxed text-[var(--bg-ink)]">
                    {result.explanation}
                  </p>
                  {result.curriculumMatchNote && (
                    <div className="rounded-xl border border-[#00796B]/25 bg-[var(--bg-peacock-container)]/50 px-3 py-2 text-xs font-bold text-[#00796B]">
                      Class {profile.classLevel} · {board.shortName}: {result.curriculumMatchNote}
                    </div>
                  )}
                  {result.extractedTextSummary && (
                    <div className="rounded-2xl bg-[var(--bg-surface-variant)] p-3 text-xs leading-relaxed text-[var(--bg-ink)]">
                      <strong>Page Summary:</strong> {result.extractedTextSummary}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 1 && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm leading-relaxed text-[var(--bg-ink)]">{result.story}</p>
                  <button
                    type="button"
                    onClick={() => onSpeak(result.story, language.bcp47, language.englishName)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[#FF6F00] px-4 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>Narrate This Story</span>
                  </button>
                </div>
              )}

              {activeTab === 2 && (
                <div className="flex flex-col gap-3">
                  {recognitionError && (
                    <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
                  )}
                  {result.quizQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-2 rounded-2xl bg-[var(--bg-peacock-container)]/55 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[var(--bg-ink)]">
                          Q{idx + 1}. {q}
                        </p>
                        <button
                          type="button"
                          aria-label="Read question"
                          onClick={() => onSpeak(q, language.bcp47, language.englishName)}
                          className="shrink-0 rounded-full p-1 text-[#00796B] hover:bg-black/5 cursor-pointer"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={typedQuizAnswers[idx] || ''}
                          onChange={(e) =>
                            setTypedQuizAnswers((prev) => ({...prev, [idx]: e.target.value}))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              void evaluateQuizAnswer(idx, q, typedQuizAnswers[idx] || '');
                            }
                          }}
                          placeholder="Type or speak your answer..."
                          className="flex-1 rounded-xl border border-[#00796B]/30 bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--bg-ink)]"
                        />
                        {sttSupported && (
                          <button
                            type="button"
                            disabled={isTranscribing || isEvaluating}
                            onClick={() => {
                              if (isListening) {
                                onStopListening();
                              } else {
                                setActiveQuizIdx(idx);
                                onStartListening((ans) => {
                                  setTypedQuizAnswers((prev) => ({...prev, [idx]: ans}));
                                  void evaluateQuizAnswer(idx, q, ans);
                                });
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-extrabold text-white cursor-pointer ${
                              isListening && activeQuizIdx === idx ? 'bg-[#C62828]' : 'bg-[#00796B]'
                            }`}
                          >
                            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isListening && activeQuizIdx === idx ? 'Stop' : 'Speak'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!(typedQuizAnswers[idx] || '').trim() || isEvaluating}
                          onClick={() =>
                            void evaluateQuizAnswer(idx, q, typedQuizAnswers[idx] || '')
                          }
                          className="rounded-xl bg-[#E65100] px-3 py-2 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
                        >
                          Check
                        </button>
                      </div>
                      {isEvaluating && activeQuizIdx === idx && (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#00796B]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Checking your answer...</span>
                        </div>
                      )}
                      {evalFeedback && evalFeedback.questionIdx === idx && (
                        <div className="rounded-xl bg-[var(--bg-banyan-container)] p-2.5 text-xs text-[var(--bg-on-banyan-container)]">
                          <div className="font-extrabold text-[#2E7D32]">
                            {evalFeedback.result} • {evalFeedback.feedback}
                          </div>
                          {evalFeedback.gentleExplanation && (
                            <p className="mt-1">{evalFeedback.gentleExplanation}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. MY TEXTBOOKS (Exact TextbookLibraryScreen.kt) ==================== */
export function MyTextbooksView({
  profile,
  language,
  board,
  chapters,
  googleSources,
  syncedFromGoogle,
  isSyncingBooks,
  syncError,
  onClearSyncError,
  isListening,
  isTranscribing,
  sttSupported,
  recognitionError,
  onClearRecognitionError,
  onToggleDownload,
  onDownloadAll,
  onDiscoverChapters,
  onSpeakChapter,
  onQuizChapter,
  onAskLiveTeacherAboutQuery,
  onStartVoiceSearch,
  onStopVoiceSearch,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  chapters: TextbookChapter[];
  googleSources: StudySourceLink[];
  syncedFromGoogle: boolean;
  isSyncingBooks: boolean;
  syncError: string | null;
  onClearSyncError: () => void;
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  recognitionError: string | null;
  onClearRecognitionError: () => void;
  onToggleDownload: (id: string) => void;
  onDownloadAll: () => void;
  onDiscoverChapters: () => Promise<void>;
  onSpeakChapter: (chapter: TextbookChapter) => void;
  onQuizChapter: (chapter: TextbookChapter) => void;
  onAskLiveTeacherAboutQuery: (query: string) => void;
  onStartVoiceSearch: (onQuery: (q: string) => void) => void;
  onStopVoiceSearch: () => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleDiscover = async () => {
    if (isSyncingBooks) return;
    setLocalError(null);
    onClearSyncError();
    try {
      await onDiscoverChapters();
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to download board textbooks from Google right now.',
      );
    }
  };

  // Strictly match ALL THREE curriculum filters: Class + Board + Language
  const scopedChapters = chapters.filter(
    (ch) =>
      ch.classLevel === profile.classLevel &&
      ch.boardCode === board.code &&
      ch.languageCode === language.code,
  );

  const filtered = scopedChapters.filter((ch) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      ch.title.toLowerCase().includes(q) ||
      (ch.bookTitle || '').toLowerCase().includes(q) ||
      ch.subject.toLowerCase().includes(q) ||
      ch.summary.toLowerCase().includes(q) ||
      ch.type.toLowerCase().includes(q)
    );
  });

  const offlineCount = scopedChapters.filter((c) => c.downloaded).length;
  const allDownloaded = scopedChapters.length > 0 && offlineCount === scopedChapters.length;
  const activeError = localError || syncError;

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="My Textbooks"
        subtitle={`Class ${profile.classLevel} • ${board.shortName} • ${language.nativeName}`}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            disabled={isSyncingBooks}
            onClick={() => void handleDiscover()}
            aria-label={`Sync Class ${profile.classLevel} ${board.shortName} books from Google`}
            title={`Re-download Class ${profile.classLevel} ${board.shortName} (${language.englishName}) books from Google`}
            className="grid h-10 w-10 place-items-center rounded-full text-[#00796B] hover:bg-black/5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-5 w-5 ${isSyncingBooks ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-10 pt-2 sm:px-6 lg:px-8">
        <div className="rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-peacock-container)] p-4.5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-[var(--bg-on-peacock-container)] sm:text-xl">
                <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  Class {profile.classLevel} · {board.shortName} · {language.nativeName}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--bg-on-peacock-container)]/85 sm:text-sm">
                {isSyncingBooks
                  ? `Checking Google & downloading required Class ${profile.classLevel} ${board.authority} (${language.englishName}) books into offline storage...`
                  : syncedFromGoogle
                    ? `${offlineCount} Class ${profile.classLevel} ${board.authority} (${language.englishName}) books fetched from Google and saved offline.`
                    : `Search poems or stories by typing or speaking, auto-download ${board.authority} books from Google, listen offline, or play a quiz.`}
              </p>
            </div>
            <button
              type="button"
              disabled={allDownloaded}
              onClick={onDownloadAll}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#00796B] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
            >
              <CloudDownload className="h-4 w-4" aria-hidden="true" />
              <span>{allDownloaded ? `All ${offlineCount} Saved Offline` : 'Save All Offline'}</span>
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 md:flex-row md:items-center">
            <div className="flex flex-1 gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search Class ${profile.classLevel} ${board.shortName} books, poems, stories...`}
                className="flex-1 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-surface)] px-4 py-2.5 text-sm text-[var(--bg-ink)]"
              />
              {sttSupported && (
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={() =>
                    isListening ? onStopVoiceSearch() : onStartVoiceSearch((q) => setQuery(q))
                  }
                  aria-label={isListening ? 'Stop voice search' : 'Search by voice'}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white disabled:opacity-60 cursor-pointer ${
                    isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
                  }`}
                >
                  {isTranscribing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={isSyncingBooks}
              onClick={() => void handleDiscover()}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-[#00796B]/35 bg-[var(--bg-surface)] px-4 py-2 text-xs font-extrabold text-[#00796B] disabled:opacity-55 cursor-pointer"
            >
              {isSyncingBooks ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isSyncingBooks
                  ? `Downloading from Google...`
                  : `Sync Class ${profile.classLevel} Books from Google`}
              </span>
            </button>
          </div>

          {googleSources.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#00796B]/15 pt-3">
              <span className="text-[11px] font-extrabold text-[#00796B]">
                Verified Google Textbook Sources:
              </span>
              {googleSources.slice(0, 4).map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-[230px] items-center gap-1 rounded-lg border border-[#00796B]/25 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[#00796B] hover:bg-[var(--bg-cream)]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>

        {isSyncingBooks && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-[#00796B]/25 bg-[var(--bg-surface)] px-4 py-3 text-xs font-bold text-[#00796B]">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Background check running: searching Google for Class {profile.classLevel} {board.shortName} ({language.englishName}) textbooks and saving them to offline My Textbooks...
            </span>
          </div>
        )}

        {activeError && (
          <InlineAlert
            message={activeError}
            onDismiss={() => {
              setLocalError(null);
              onClearSyncError();
            }}
          />
        )}
        {recognitionError && (
          <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
        )}

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {filtered.length === 0 ? (
            <div className="col-span-full flex flex-col items-center gap-2.5 rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm font-bold text-[var(--bg-ink)]">
                No offline chapters matched &ldquo;{query}&rdquo;
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onAskLiveTeacherAboutQuery(query)}
                  className="rounded-xl bg-[#E65100] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  Ask Live Teacher about &ldquo;{query}&rdquo;
                </button>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-4 py-2 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                >
                  Show All
                </button>
              </div>
            </div>
          ) : (
            filtered.map((ch) => (
              <article
                key={ch.id}
                className="flex flex-col justify-between rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#00796B]">
                        Class {ch.classLevel} • {ch.boardShort || board.shortName} • {ch.subject} • {ch.type}
                      </span>
                      {ch.bookTitle && (
                        <div className="mt-0.5 truncate text-[11px] font-extrabold text-[#E65100]">
                          {ch.bookTitle}
                        </div>
                      )}
                      <h3 className="mt-0.5 font-display text-base font-bold text-[var(--bg-ink)]">
                        {ch.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleDownload(ch.id)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        ch.downloaded
                          ? 'bg-[var(--bg-banyan-container)] text-[var(--bg-on-banyan-container)]'
                          : 'bg-[var(--bg-surface-variant)] text-[var(--bg-muted)]'
                      }`}
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{ch.downloaded ? 'Saved Offline' : 'Save Offline'}</span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--bg-muted)]">
                    {ch.summary}
                  </p>
                  {ch.sourceUrl && (
                    <a
                      href={ch.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex max-w-full items-center gap-1 text-[11px] font-bold text-[#00796B] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {ch.sourceTitle || 'Google Textbook Reference'}
                      </span>
                    </a>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSpeakChapter(ch)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#E65100] px-3 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Listen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuizChapter(ch)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#8E24AA] px-3 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <span>Play Quiz</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 4. PLAY A QUIZ (Exact VoiceQuizScreen.kt) ==================== */
export function VoiceQuizView({
  profile,
  language,
  board,
  initialTopic,
  isSpeaking,
  isLoadingSpeech,
  isListening,
  isTranscribing,
  sttSupported,
  recognitionError,
  onClearRecognitionError,
  onSpeak,
  onStartListening,
  onStopListening,
  onAwardStars,
  onSaveQuizAttempt,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  initialTopic: string;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  recognitionError: string | null;
  onClearRecognitionError: () => void;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onStartListening: (onFinal: (spoken: string) => void) => void;
  onStopListening: () => void;
  onAwardStars: (delta: number) => void;
  onSaveQuizAttempt: (attempt: Omit<QuizAttemptRecord, 'id' | 'completedAt'>) => void;
  onBack: () => void;
}) {
  const quizSubjects = useMemo(
    () => getQuizSubjectsForContext(language, profile.classLevel, board),
    [board, language, profile.classLevel],
  );
  const [selectedSubject, setSelectedSubject] = useState(() => quizSubjects[0]);
  const [topic, setTopic] = useState(initialTopic || 'Plants & Nature');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('EASY');

  useEffect(() => {
    if (!quizSubjects.includes(selectedSubject)) {
      setSelectedSubject(quizSubjects[0]);
    }
  }, [quizSubjects, selectedSubject]);

  // Book Photo Story/Poem Quiz state (matches VoiceQuizScreen.kt!)
  const [bookPhotoPreview, setBookPhotoPreview] = useState<string | null>(null);
  const [bookPhotoBase64, setBookPhotoBase64] = useState<string | null>(null);
  const [bookPhotoMime, setBookPhotoMime] = useState<string>('image/jpeg');
  const [bookPhotoRotation, setBookPhotoRotation] = useState(0);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [storyRecap, setStoryRecap] = useState('');
  const [recapContentType, setRecapContentType] = useState('LESSON');
  const [showRecap, setShowRecap] = useState(false);
  const [activeQuizTopic, setActiveQuizTopic] = useState('');

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missedQuestions, setMissedQuestions] = useState<QuizQuestion[]>([]);
  const [completed, setCompleted] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingFromPhoto, setGeneratingFromPhoto] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [heardAnswer, setHeardAnswer] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  const current = !completed ? questions[index] : undefined;

  const speakQuestionAndOptions = (q: QuizQuestion) => {
    const letters = ['A', 'B', 'C', 'D'];
    const full = `${q.question}. ${q.options.map((opt, i) => `Option ${letters[i]}: ${opt}`).join('. ')}`;
    onSpeak(full, language.bcp47, language.englishName);
  };

  const handleBookPhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setApiError(null);
    setBookPhotoRotation(0);
    void prepareImageForUpload(file)
      .then((prepared) => {
        setBookPhotoPreview(prepared.previewUrl);
        setBookPhotoBase64(prepared.base64 || null);
        setBookPhotoMime(prepared.mimeType);
      })
      .catch((err) => {
        reportClientError({source: 'VoiceQuizView.handleBookPhotoSelect', error: err});
        setApiError(FRIENDLY_ERRORS.textbookPhotoRead);
      });
  };

  const startQuiz = async (fromPhoto: boolean) => {
    if (isGenerating) return;
    if (fromPhoto && !bookPhotoBase64) return;
    const cleanTopic = topic.trim() || 'Plants & Nature';

    setApiError(null);
    setHeardAnswer(null);
    onClearRecognitionError();
    setIsGenerating(true);
    setGeneratingFromPhoto(fromPhoto);
    setCompleted(false);
    setScore(0);
    setStreak(0);
    setMissedQuestions([]);
    setSelectedIdx(null);
    setShowRecap(false);

    try {
      const resp = await fetch('/api/quiz', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          subject: selectedSubject,
          topic: cleanTopic,
          difficulty,
          imageBase64: fromPhoto ? bookPhotoBase64 : null,
          mimeType: fromPhoto ? bookPhotoMime : 'image/jpeg',
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });

      const data = (await resp.json()) as {
        detectedTopic?: string;
        contentType?: string;
        storyOrPoemRecap?: string;
        questions?: QuizQuestion[];
        error?: string;
      };
      if (!resp.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Unable to generate quiz questions right now.');
      }

      setQuestions(data.questions);
      setActiveQuizTopic(data.detectedTopic || cleanTopic);
      setStoryRecap(data.storyOrPoemRecap || '');
      setRecapContentType(data.contentType || 'LESSON');
      setIndex(0);
      setSelectedIdx(null);
      speakQuestionAndOptions(data.questions[0]);
    } catch (err) {
      reportClientError({
        source: 'VoiceQuizView.startQuiz',
        error: err,
        extra: {fromPhoto, subject: selectedSubject, topic: cleanTopic},
      });
      setApiError(FRIENDLY_ERRORS.quizStart);
    } finally {
      setIsGenerating(false);
      setGeneratingFromPhoto(false);
    }
  };

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedIdx !== null) return;
    setSelectedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
      onAwardStars(2);
      onSpeak(`${language.praise} ${current.explanation}`, language.bcp47, language.englishName);
    } else {
      setStreak(0);
      setMissedQuestions((prev) => [...prev, current]);
      onSpeak(
        `${language.encouragement} ${current.explanation}`,
        language.bcp47,
        language.englishName,
      );
    }
  };

  const handleVoiceAnswer = (spoken: string) => {
    if (!current || selectedIdx !== null) return;
    const trimmed = spoken.trim();
    setHeardAnswer(trimmed);
    const lower = trimmed.toLowerCase();

    const optMatchers: Array<string[]> = [
      ['option a', 'a', 'first', '1', 'one', 'अ', 'ए', 'पहिला', 'पहला', 'एक', '१'],
      ['option b', 'b', 'second', '2', 'two', 'ब', 'बी', 'दुसरा', 'दूसरा', 'दोन', 'दो', '२'],
      ['option c', 'c', 'third', '3', 'three', 'क', 'सी', 'तिसरा', 'तीसरा', 'तीन', '३'],
      ['option d', 'd', 'fourth', '4', 'four', 'ड', 'डी', 'चौथा', 'चार', '४'],
    ];

    for (let i = 0; i < optMatchers.length; i++) {
      const tokens = optMatchers[i];
      if (
        tokens.some(
          (tok) =>
            lower === tok ||
            lower.includes(`option ${tok}`) ||
            (tok.length > 1 && lower.includes(tok)),
        )
      ) {
        handleSelectOption(i);
        return;
      }
    }

    const matchedIdx = current.options.findIndex((opt) => {
      const optClean = opt.trim().toLowerCase();
      if (!optClean) return false;
      return (
        lower.includes(optClean) ||
        optClean.includes(lower) ||
        (optClean.length >= 4 && lower.includes(optClean.slice(0, 5)))
      );
    });
    if (matchedIdx !== -1) {
      handleSelectOption(matchedIdx);
    }
  };

  const handleNext = () => {
    setHeardAnswer(null);
    if (index + 1 < questions.length) {
      const next = index + 1;
      setIndex(next);
      setSelectedIdx(null);
      speakQuestionAndOptions(questions[next]);
    } else {
      setCompleted(true);
      onSaveQuizAttempt({
        subject: selectedSubject,
        topic: activeQuizTopic || topic,
        difficulty,
        correctCount: score,
        totalQuestions: questions.length,
      });
      onSpeak(
        `${language.praise} ${profile.childName}! You got ${score} out of ${questions.length} right!`,
        language.bcp47,
        language.englishName,
      );
    }
  };

  const handleRetryMissed = () => {
    if (missedQuestions.length === 0) return;
    const retrySet = [...missedQuestions];
    setQuestions(retrySet);
    setIndex(0);
    setScore(0);
    setStreak(0);
    setMissedQuestions([]);
    setSelectedIdx(null);
    setCompleted(false);
    speakQuestionAndOptions(retrySet[0]);
  };

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="Play a Quiz"
        subtitle={`Class ${profile.classLevel} • ${board.shortName}`}
        onBack={onBack}
        rightSlot={
          <div className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-[var(--bg-turmeric-container)] px-2.5 py-1 font-display text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums">
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{profile.stars}</span>
          </div>
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-10 pt-2 sm:px-6 lg:px-8">
        {recognitionError && (
          <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
        )}

        <div
          className={
            !current && !completed
              ? 'grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:gap-6'
              : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6'
          }
        >
          {/* Book Photo Story/Poem Quiz Card (matches VoiceQuizScreen.kt!) */}
          {!current && !completed && (
            <div className="flex flex-col gap-3.5 rounded-[24px] border border-[#8E24AA]/25 bg-[var(--bg-surface)] p-4.5 sm:p-5">
              <div
                className="rounded-2xl p-4 text-white"
                style={{
                  background: 'linear-gradient(135deg, #8E24AA 0%, #AB47BC 100%)',
                }}
              >
                <h3 className="font-display text-base font-bold sm:text-lg">
                  Snap Your Story or Poem Page!
                </h3>
                <p className="mt-1 text-xs text-white/90 sm:text-sm">
                  Upload today&apos;s school page — Boli-Guru turns it into a fun 5-question game!
                </p>
              </div>

              <label className="flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#8E24AA]/45 bg-[var(--bg-berry-container)]/60 px-4 py-3 text-xs font-extrabold text-[var(--bg-on-berry-container)] transition-colors hover:bg-[var(--bg-berry-container)] sm:text-sm">
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{bookPhotoPreview ? 'Change Book Photo' : 'Upload Book Page Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBookPhotoSelect}
                  className="hidden"
                />
              </label>

              {bookPhotoPreview && (
                <>
                  <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl bg-black/5 sm:h-56">
                    <img
                      src={bookPhotoPreview}
                      alt="Selected book page for quiz"
                      style={{transform: `rotate(${bookPhotoRotation}deg)`}}
                      className="h-full w-full object-contain transition-transform"
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => {
                        setBookPhotoPreview(null);
                        setBookPhotoBase64(null);
                      }}
                      className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-black/55 text-white cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBookPhotoRotation((r) => (r + 90) % 360)}
                      className="inline-flex min-h-[46px] items-center justify-center rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                    >
                      <RotateCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void startQuiz(true)}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#8E24AA] px-4 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer"
                    >
                      {isGenerating && generatingFromPhoto ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      <span>
                        {isGenerating && generatingFromPhoto
                          ? 'Reading Story/Poem...'
                          : 'Make Quiz from Book!'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Topic & Difficulty Quiz Setup Card */}
          <div
            className={`flex flex-col gap-3.5 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5 sm:p-5 ${
              current || completed ? 'lg:sticky lg:top-28 lg:col-span-4' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-full border-[3px] border-[#F3D8FA] ${
                  isSpeaking ? 'boli-speaking-ring' : ''
                }`}
              >
                <img
                  src={teacherAvatarImg}
                  alt="Boli-Guru Quiz Teacher"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#8E24AA] sm:text-lg">
                  Audio-Visual Quiz
                </h3>
                <p className="text-xs text-[var(--bg-muted)]">
                  5 Questions • Tap or Speak • {language.nativeName}
                </p>
              </div>
            </div>

            {/* Subject Chips */}
            <div className="flex flex-wrap gap-1.5 pb-0.5">
              {quizSubjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSelectedSubject(subj)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-extrabold cursor-pointer ${
                    selectedSubject === subj
                      ? 'border-[#8E24AA] bg-[var(--bg-berry-container)] text-[#8E24AA]'
                      : 'border-[var(--bg-border)] bg-[var(--bg-cream)] text-[var(--bg-muted)]'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={topic}
              disabled={isGenerating}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void startQuiz(false);
              }}
              placeholder="Book story or poem topic"
              className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
            />

            {/* Difficulty Selector (Easy / Medium / Challenging — matches VoiceQuizScreen.kt) */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  {id: 'EASY', label: 'Easy'},
                  {id: 'MEDIUM', label: 'Medium'},
                  {id: 'CHALLENGING', label: 'Challenging'},
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`rounded-xl border py-2 text-xs font-extrabold cursor-pointer ${
                    difficulty === d.id
                      ? 'border-[#E65100] bg-[#E65100] text-white'
                      : 'border-[var(--bg-border)] bg-[var(--bg-cream)] text-[var(--bg-ink)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void startQuiz(false)}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#8E24AA] px-3 text-sm font-extrabold text-white disabled:opacity-60 cursor-pointer"
              >
                {isGenerating && !generatingFromPhoto && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {isGenerating && !generatingFromPhoto
                    ? 'Creating Quiz...'
                    : questions.length > 0
                      ? 'New Quiz'
                      : 'Start Quiz'}
                </span>
              </button>
              <button
                type="button"
                disabled={!current}
                onClick={() => current && speakQuestionAndOptions(current)}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-sm font-extrabold text-[var(--bg-ink)] disabled:opacity-45 cursor-pointer"
              >
                {isLoadingSpeech ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#8E24AA]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#8E24AA]" aria-hidden="true" />
                )}
                <span>Read Aloud</span>
              </button>
            </div>
          </div>

          {/* Right Stage: Completion Celebration OR Active Quiz Question */}
          {(completed || current) && (
            <div className="flex flex-col gap-4 lg:col-span-8">
              {/* Completion Celebration Card + Retry Missed Questions */}
              {completed && questions.length > 0 && (
                <div className="flex flex-col items-center gap-3.5 rounded-[24px] border border-amber-500/35 bg-[var(--bg-turmeric-container)] p-6 text-center sm:p-8">
                  <div className="grid h-16 w-16 place-items-center rounded-full bg-amber-500 text-white shadow-sm">
                    <Trophy className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[var(--bg-on-turmeric-container)]">
                    {language.praise}
                  </h3>
                  <p className="text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums sm:text-base">
                    Score: {score} / {questions.length} Correct • +{score * 2} Stars Earned
                  </p>
                  <div className="mt-1 flex flex-wrap justify-center gap-2.5">
                    {missedQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRetryMissed}
                        className="min-h-[46px] rounded-2xl bg-[#00796B] px-6 text-xs font-extrabold text-white cursor-pointer sm:text-sm"
                      >
                        Retry {missedQuestions.length} Missed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void startQuiz(false)}
                      className="min-h-[46px] rounded-2xl bg-[#8E24AA] px-6 text-xs font-extrabold text-white cursor-pointer sm:text-sm"
                    >
                      Play Again
                    </button>
                  </div>
                </div>
              )}

              {/* Active Quiz Question Stage */}
              {current && (
                <div className="flex flex-col gap-4 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5 sm:p-6">
                  {/* Step Header + Streak Badge */}
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#8E24AA] tabular-nums sm:text-sm">
                    <span>
                      Question {index + 1} of {questions.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {streak >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-marigold-container)] px-2.5 py-0.5 text-[11px] font-extrabold text-[#E65100]">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {streak} Streak!
                        </span>
                      )}
                      {sttSupported && selectedIdx === null && (
                        <button
                          type="button"
                          disabled={isTranscribing}
                          onClick={() =>
                            isListening ? onStopListening() : onStartListening(handleVoiceAnswer)
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-60 cursor-pointer sm:text-xs ${
                            isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
                          }`}
                        >
                          {isTranscribing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isTranscribing
                              ? 'Checking...'
                              : isListening
                                ? 'Listening...'
                                : 'Speak Answer'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Colorful Question Step Dots (matches VoiceQuizScreen.kt) */}
                  <div className="flex gap-1.5">
                    {questions.map((qItem, idx) => (
                      <div
                        key={qItem.id}
                        className={`h-2 flex-1 rounded-full transition-colors ${
                          idx < index
                            ? 'bg-[#2E7D32]'
                            : idx === index
                              ? 'bg-[#8E24AA]'
                              : 'bg-[var(--bg-border)]'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Collapsible Story/Poem Recap Bar */}
                  {storyRecap && (
                    <div className="rounded-2xl border border-[#00796B]/30 bg-[var(--bg-peacock-container)]/55 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-extrabold text-[#00796B]">
                          {recapContentType} Recap • {activeQuizTopic}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Listen to recap"
                            onClick={() => onSpeak(storyRecap, language.bcp47, language.englishName)}
                            className="rounded-full p-1 text-[#00796B] hover:bg-black/5 cursor-pointer"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowRecap((v) => !v)}
                            className="rounded-full border border-[#00796B]/35 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#00796B] cursor-pointer"
                          >
                            {showRecap ? 'Hide' : 'Read'}
                          </button>
                        </div>
                      </div>
                      {showRecap && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--bg-ink)] sm:text-sm">
                          {storyRecap}
                        </p>
                      )}
                    </div>
                  )}

                  {heardAnswer && selectedIdx === null && (
                    <p className="text-[11px] font-semibold text-[var(--bg-muted)]">
                      Heard: &ldquo;{heardAnswer}&rdquo; — say A, B, C, or D (अ/ब/क/ड) or tap an option.
                    </p>
                  )}

                  <h3 className="font-display text-lg font-bold leading-snug text-[var(--bg-ink)] sm:text-xl">
                    {current.question}
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {current.options.map((opt, idx) => {
                      const letter = ['A', 'B', 'C', 'D'][idx];
                      const isSelected = selectedIdx === idx;
                      const isCorrect = idx === current.correctIndex;
                      let stateClass =
                        'border-[var(--bg-border)] bg-[var(--bg-surface)] text-[var(--bg-ink)] hover:border-[#8E24AA]';
                      if (selectedIdx !== null) {
                        if (isCorrect) {
                          stateClass =
                            'border-[#2E7D32] bg-[var(--bg-banyan-container)] text-[var(--bg-on-banyan-container)]';
                        } else if (isSelected) {
                          stateClass = 'border-[#C62828] bg-[#FFDAD6] text-[#8C1D18]';
                        }
                      }
                      return (
                        <div
                          key={`${current.id}-${idx}`}
                          className={`flex min-h-[56px] w-full items-center gap-1 rounded-2xl border transition-colors ${stateClass}`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectOption(idx)}
                            className="flex flex-1 items-center justify-between gap-2 px-3.5 py-3 text-left text-sm font-bold cursor-pointer"
                          >
                            <span>
                              <strong className="mr-2 font-display">{letter}.</strong>
                              {opt}
                            </span>
                            {selectedIdx !== null && isCorrect && (
                              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#2E7D32]" />
                            )}
                            {selectedIdx !== null && isSelected && !isCorrect && (
                              <XCircle className="h-4.5 w-4.5 shrink-0 text-[#C62828]" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Read option ${letter}`}
                            onClick={() =>
                              onSpeak(
                                `Option ${letter}: ${opt}`,
                                language.bcp47,
                                language.englishName,
                              )
                            }
                            className="mr-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#8E24AA] hover:bg-black/5 cursor-pointer"
                          >
                            <Volume2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {selectedIdx !== null && (
                    <>
                      <div className="rounded-2xl bg-[var(--bg-banyan-container)] p-3.5 text-xs font-semibold leading-relaxed text-[var(--bg-on-banyan-container)] sm:text-sm">
                        {current.explanation}
                      </div>
                      <button
                        type="button"
                        onClick={handleNext}
                        className="min-h-[48px] rounded-2xl bg-[#00796B] px-5 text-sm font-extrabold text-white cursor-pointer sm:self-end"
                      >
                        {index + 1 < questions.length ? 'Next Question →' : 'Finish Quiz & Celebrate'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 5. MY LEARNING PROGRESS (Exact ProgressAndParentScreens.kt) ==================== */
export function LearningProgressView({
  profile,
  board,
  lessons,
  quizAttempts,
  onSpeak,
  onBack,
}: {
  profile: StudentProfile;
  board: EducationBoard;
  lessons: OfflineLessonRecord[];
  quizAttempts: QuizAttemptRecord[];
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onBack: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'activity' | 'offline'>('activity');

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="My Learning Progress"
        subtitle={`${profile.childName} • Class ${profile.classLevel} (${board.shortName})`}
        onBack={onBack}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-10 pt-2 sm:px-6 lg:px-8">
        {/* Exact 3 Summary Stat Cards from ProgressScreen */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-5">
          <div className="flex flex-col items-center rounded-[20px] bg-[var(--bg-turmeric-container)] px-3 py-3.5 text-center sm:py-5">
            <span className="font-display text-lg font-bold text-[#92400E] tabular-nums sm:text-2xl">
              {profile.stars} ⭐
            </span>
            <span className="mt-0.5 text-[11px] font-bold text-[#92400E] sm:text-xs">Stars</span>
          </div>
          <div className="flex flex-col items-center rounded-[20px] bg-[var(--bg-peacock-container)] px-3 py-3.5 text-center sm:py-5">
            <span className="font-display text-lg font-bold text-[#00796B] tabular-nums sm:text-2xl">
              {profile.sessionsCompleted}
            </span>
            <span className="mt-0.5 text-[11px] font-bold text-[#00796B] sm:text-xs">
              Sessions
            </span>
          </div>
          <div className="flex flex-col items-center rounded-[20px] bg-[var(--bg-banyan-container)] px-3 py-3.5 text-center sm:py-5">
            <span className="font-display text-lg font-bold text-[#2E7D32] tabular-nums sm:text-2xl">
              {lessons.length}
            </span>
            <span className="mt-0.5 text-[11px] font-bold text-[#2E7D32] sm:text-xs">
              Offline Pack
            </span>
          </div>
        </div>

        {/* 2 Tabs: Recent Activity & Offline Pack */}
        <div className="grid w-full max-w-md grid-cols-2 gap-1.5 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`rounded-xl py-2.5 text-xs font-extrabold cursor-pointer sm:text-sm ${
              activeTab === 'activity'
                ? 'bg-[#00796B] text-white'
                : 'text-[var(--bg-muted)] hover:text-[var(--bg-ink)]'
            }`}
          >
            Recent Activity
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('offline')}
            className={`rounded-xl py-2.5 text-xs font-extrabold cursor-pointer sm:text-sm ${
              activeTab === 'offline'
                ? 'bg-[#E65100] text-white'
                : 'text-[var(--bg-muted)] hover:text-[var(--bg-ink)]'
            }`}
          >
            Offline Pack ({lessons.length})
          </button>
        </div>

        {activeTab === 'activity' ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:gap-5">
            {quizAttempts.map((attempt) => (
              <div
                key={attempt.id}
                className="rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:p-5"
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold sm:text-xs">
                  <span className="text-[#E65100]">Voice Quiz • {attempt.difficulty}</span>
                  <span className="text-[#2E7D32] tabular-nums">
                    {attempt.correctCount}/{attempt.totalQuestions} Correct
                  </span>
                </div>
                <div className="mt-1.5 font-display text-base font-bold text-[var(--bg-ink)] sm:text-lg">
                  {attempt.subject}: {attempt.topic}
                </div>
              </div>
            ))}

            {lessons.map((lesson) => (
              <div
                key={`act-${lesson.id}`}
                className="rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:p-5"
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold sm:text-xs">
                  <span className="text-[#00796B]">
                    Class {lesson.classLevel} • {lesson.boardShort}
                  </span>
                  <span className="text-[#2E7D32]">Completed ✓</span>
                </div>
                <div className="mt-1.5 font-display text-base font-bold text-[var(--bg-ink)] sm:text-lg">
                  {lesson.title}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--bg-muted)] sm:text-sm">
                  {lesson.spokenText}
                </p>
              </div>
            ))}

            {quizAttempts.length === 0 && lessons.length === 0 && (
              <div className="col-span-full rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--bg-muted)]">
                Talk with Boli-Guru, scan a textbook page, or play a quiz to see your activity here.
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:gap-5">
            {lessons.length === 0 ? (
              <div className="col-span-full rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--bg-muted)]">
                Lessons from Talk Live and Textbook Photo are automatically cached here for offline revision.
              </div>
            ) : (
              lessons.map((lesson) => {
                const lessonLang = findLanguageByCode(lesson.languageCode);
                return (
                  <div
                    key={lesson.id}
                    className="flex flex-col gap-2.5 rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#2E7D32] sm:text-xs">
                        Class {lesson.classLevel} • {lesson.boardShort} • {lessonLang.nativeName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSpeak(lesson.spokenText, lessonLang.bcp47, lessonLang.englishName)
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E65100] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </button>
                    </div>
                    <h4 className="font-display text-base font-bold text-[var(--bg-ink)] sm:text-lg">
                      {lesson.title}
                    </h4>
                    <p className="text-xs leading-relaxed text-[var(--bg-muted)] sm:text-sm">
                      {lesson.spokenText}
                    </p>
                    {lesson.storyText && (
                      <div className="rounded-xl bg-[var(--bg-turmeric-container)]/65 p-3 text-xs text-[var(--bg-on-turmeric-container)] sm:text-sm">
                        <strong>Story:</strong> {lesson.storyText}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== 6. PARENT MODE (Exact ProgressAndParentScreens.kt) ==================== */
export function ParentModeView({
  profile,
  parentPinHash,
  language,
  parentLanguage,
  board,
  recentTopics,
  toastMessage,
  isLoadingSpeech,
  onOpenParentLanguagePicker,
  onSpeak,
  onOpenEditDialog,
  onResetAllData,
  onSignOut,
  onBack,
}: {
  profile: StudentProfile;
  parentPinHash: string;
  language: BoliLanguage;
  parentLanguage: BoliLanguage;
  board: EducationBoard;
  recentTopics: string[];
  toastMessage?: string;
  isLoadingSpeech: boolean;
  onOpenParentLanguagePicker: () => void;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onOpenEditDialog: () => void;
  onResetAllData: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBack: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [aiReport, setAiReport] = useState<{
    summary: string;
    doingWellIn: string;
    waysToHelpAtHome: string;
  } | null>(null);

  const defaultSummary = `${profile.childName} is studying in Class ${profile.classLevel} (${board.fullName}) with ${profile.sessionsCompleted} completed lessons and ${profile.stars} stars earned. Voice explanations, textbook analysis, and quizzes are synced to Class ${profile.classLevel} and ${board.shortName}.`;

  const isGeneratingReportRef = useRef(false);
  const lastFetchedReportKeyRef = useRef('');

  const generateWeeklyReport = async (force = false) => {
    const requestKey = `${profile.childName}|${profile.classLevel}|${board.fullName}|${profile.stars}|${profile.sessionsCompleted}|${parentLanguage.code}|${recentTopics.join(',')}`;
    if (isGeneratingReportRef.current) return;
    if (!force && lastFetchedReportKeyRef.current === requestKey && aiReport) return;

    isGeneratingReportRef.current = true;
    setReportError(null);
    setIsGeneratingReport(true);
    try {
      const resp = await fetch('/api/parent-report', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          childName: profile.childName,
          classLevel: profile.classLevel,
          boardCode: board.code,
          boardShort: board.shortName,
          boardName: board.fullName,
          boardAuthority: board.authority,
          boardState: board.state,
          stars: profile.stars,
          sessionsCompleted: profile.sessionsCompleted,
          recentTopics,
          parentLanguageName: parentLanguage.englishName,
          parentLanguageNative: parentLanguage.nativeName,
        }),
      });
      const data = (await resp.json()) as {
        report?: {summary: string; doingWellIn: string; waysToHelpAtHome: string};
        error?: string;
      };
      if (!resp.ok || !data.report) {
        throw new Error(data.error || 'Could not generate weekly report.');
      }
      lastFetchedReportKeyRef.current = requestKey;
      setAiReport(data.report);
    } catch (err) {
      reportClientError({source: 'ParentModeView.generateWeeklyReport', error: err});
      setReportError(FRIENDLY_ERRORS.parentReport);
    } finally {
      isGeneratingReportRef.current = false;
      setIsGeneratingReport(false);
    }
  };

  // Auto-refresh report when unlocked or parent language / Class / Board filter changes
  useEffect(() => {
    if (unlocked) {
      void generateWeeklyReport(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, parentLanguage.code, profile.classLevel, board.code]);

  const handleUnlock = async () => {
    const digits = pin.trim();
    if (!/^\d{4}$/.test(digits)) {
      setError('Please enter your 4-digit Parent Mode PIN.');
      return;
    }
    const enteredHash = await hashParentPin(digits);
    if (parentPinHash && enteredHash === parentPinHash) {
      setUnlocked(true);
      setError('');
      setPin('');
    } else {
      setError('Incorrect PIN. Enter the 4-digit PIN you created during profile setup.');
    }
  };

  const activeSummary = aiReport?.summary || defaultSummary;
  const activeDoingWell =
    aiReport?.doingWellIn ||
    `Listening to stories & Class ${profile.classLevel} vocabulary`;
  const activeHomeTip =
    aiReport?.waysToHelpAtHome ||
    `Ask ${profile.childName} to retell today's poem or chapter in 3 simple sentences after school.`;

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="Parent Mode"
        onBack={onBack}
        rightSlot={
          unlocked ? (
            <button
              type="button"
              onClick={() => {
                setUnlocked(false);
                setConfirmReset(false);
              }}
              className="rounded-full border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-bold text-[var(--bg-ink)] cursor-pointer"
            >
              Lock
            </button>
          ) : undefined
        }
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pb-10 pt-2 sm:px-6 lg:px-8">
        {!unlocked ? (
          <div className="mx-auto my-6 flex w-full max-w-md flex-col gap-3.5 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-7">
            <div className="flex items-center gap-2 font-display text-xl font-bold text-[#00796B]">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <span>Guardian PIN Lock</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--bg-muted)] sm:text-sm">
              Parent Mode keeps weekly progress reports, Class/Board edits, and privacy settings safe for guardians. Enter your 4-digit Parent Mode PIN to unlock.
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleUnlock();
              }}
              placeholder="Enter 4-digit PIN"
              className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-4 py-3 text-center font-mono text-base font-bold tracking-[0.3em] text-[var(--bg-ink)]"
            />
            {error && <p className="text-xs font-bold text-[#C62828]">{error}</p>}
            <button
              type="button"
              onClick={() => void handleUnlock()}
              className="min-h-[48px] rounded-2xl bg-[#00796B] px-4 text-sm font-extrabold text-white cursor-pointer"
            >
              Unlock Parent Mode
            </button>
          </div>
        ) : (
          <>
            {toastMessage && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#2E7D32]/30 bg-[var(--bg-banyan-container)] px-4 py-3 text-xs font-bold text-[var(--bg-on-banyan-container)] sm:text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                <span>{toastMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
              <div className="flex flex-col gap-3.5 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#00796B] sm:text-xl">
                    Weekly Report
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onOpenParentLanguagePicker}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E65100]/35 bg-[var(--bg-cream)] px-3 py-1.5 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                    >
                      <Languages className="h-3.5 w-3.5 text-[#E65100]" aria-hidden="true" />
                      <span>{parentLanguage.nativeName}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isGeneratingReport}
                      onClick={() => void generateWeeklyReport(true)}
                      aria-label="Refresh weekly report"
                      className="grid h-9 w-9 place-items-center rounded-full border border-[var(--bg-border)] text-[#00796B] hover:bg-black/5 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${isGeneratingReport ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {reportError && (
                  <InlineAlert message={reportError} onDismiss={() => setReportError(null)} />
                )}

                {isGeneratingReport ? (
                  <div className="flex items-center gap-2 py-3 text-xs font-bold text-[#00796B] sm:text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Preparing report in {parentLanguage.nativeName}...</span>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-[var(--bg-ink)] sm:text-[15px]">
                    {activeSummary}
                  </p>
                )}

                <button
                  type="button"
                  disabled={isGeneratingReport}
                  onClick={() =>
                    onSpeak(
                      `${activeSummary} ${activeHomeTip}`,
                      parentLanguage.bcp47,
                      parentLanguage.englishName,
                    )
                  }
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E65100] px-4 text-sm font-extrabold text-white disabled:opacity-55 cursor-pointer"
                >
                  {isLoadingSpeech ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Listen to Audio Summary ({parentLanguage.nativeName})</span>
                </button>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-[var(--bg-banyan-container)] p-3.5 text-xs leading-relaxed text-[var(--bg-on-banyan-container)] sm:text-sm">
                    <strong>Doing Well In:</strong> {activeDoingWell}
                  </div>
                  <div className="rounded-2xl bg-[var(--bg-turmeric-container)] p-3.5 text-xs leading-relaxed text-[var(--bg-on-turmeric-container)] sm:text-sm">
                    <strong>Simple Ways to Help at Home:</strong> {activeHomeTip}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3.5 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-5">
                <h3 className="font-display text-lg font-bold text-[var(--bg-ink)] sm:text-xl">
                  Child Privacy &amp; Account
                </h3>
                <p className="text-xs font-bold text-[#2E7D32] sm:text-sm">
                  Student: {profile.childName} (Class {profile.classLevel} • {board.shortName} •{' '}
                  {language.nativeName}) • Guardian Consent Verified ✓
                </p>
                <p className="text-xs leading-relaxed text-[var(--bg-muted)] sm:text-sm">
                  All conversations are strictly private to your signed-in account. Raw child voice recordings are never permanently saved.
                </p>
                <button
                  type="button"
                  onClick={onOpenEditDialog}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#00796B] px-4 text-sm font-extrabold text-white cursor-pointer"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Data (Class, Board &amp; Name)</span>
                </button>

                {confirmReset ? (
                  <div className="flex flex-col gap-2.5 rounded-2xl border border-[#C62828]/35 bg-[#FFDAD6]/60 p-3.5">
                    <p className="text-xs font-bold text-[#8C1D18]">
                      Permanently delete this student profile, stars, and saved lessons from your account?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[42px] rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReset(false);
                          void onResetAllData();
                        }}
                        className="min-h-[42px] rounded-xl bg-[#C62828] text-xs font-extrabold text-white cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="min-h-[46px] rounded-2xl border border-[#C62828] bg-[var(--bg-surface)] px-3 text-xs font-extrabold text-[#C62828] cursor-pointer"
                    >
                      Delete Data
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUnlocked(false);
                        void onSignOut();
                      }}
                      className="min-h-[46px] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
