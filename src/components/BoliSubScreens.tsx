import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Pencil,
  Send,
  Star,
  Trophy,
  Upload,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {ChangeEvent, useEffect, useRef, useState} from 'react';
import {
  BOLI_LANGUAGES,
  BoliLanguage,
  EducationBoard,
  OfflineLessonRecord,
  QuizQuestion,
  StudentProfile,
  TextbookChapter,
} from '../data/boliGuruData';

function SubScreenHeader({
  title,
  onBack,
  rightSlot,
}: {
  title: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[var(--bg-cream)] px-3.5 pb-2.5 pt-3.5">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Home"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--bg-ink)] transition-colors hover:bg-black/5 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 className="truncate font-display text-xl font-bold text-[var(--bg-ink)]">{title}</h2>
      </div>
      {rightSlot}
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
}

export function LiveVoiceView({
  profile,
  language,
  board,
  isSpeaking,
  isLoadingSpeech,
  isListening,
  isTranscribing,
  sttSupported,
  interimTranscript,
  recognitionError,
  audioLevels,
  onClearRecognitionError,
  onSpeak,
  onStartListening,
  onStopListening,
  onCompleteSession,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  interimTranscript: string;
  recognitionError: string | null;
  audioLevels: number[];
  onClearRecognitionError: () => void;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onStartListening: (onFinal: (spoken: string) => void) => void;
  onStopListening: () => void;
  onCompleteSession: (title: string, spokenText: string) => void;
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
  const [apiError, setApiError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Sync intro message if profile/language/board changed before conversation started
  useEffect(() => {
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
  }, [board.shortName, language, profile.childName, profile.classLevel]);

  useEffect(() => {
    listRef.current?.scrollTo({top: listRef.current.scrollHeight, behavior: 'smooth'});
  }, [messages, isThinking, interimTranscript]);

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || isThinking) return;

    setApiError(null);
    onClearRecognitionError();
    const studentMsg: ChatMessage = {id: `s-${Date.now()}`, role: 'student', text: clean};
    const nextHistory = [...messages, studentMsg];
    setMessages(nextHistory);
    setInput('');
    setIsThinking(true);

    try {
      const resp = await fetch('/api/tutor', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: clean,
          history: messages.slice(-6).map((m) => ({role: m.role, text: m.text})),
          childName: profile.childName,
          classLevel: profile.classLevel,
          boardName: board.fullName,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });

      const data = (await resp.json()) as {reply?: string; error?: string};
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach Boli-Guru teacher. Please try again.');
      }

      const reply = data.reply.trim();
      setMessages((prev) => [...prev, {id: `t-${Date.now()}`, role: 'teacher', text: reply}]);
      onSpeak(reply, language.bcp47, language.englishName);
      onCompleteSession(clean.slice(0, 42), reply);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to get teacher reply.');
    } finally {
      setIsThinking(false);
    }
  };

  const lastTeacherMsg = [...messages].reverse().find((m) => m.role === 'teacher')?.text || '';

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader title="Talk Live with Boli-Guru" onBack={onBack} />

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        {/* Teacher Header Card */}
        <div className="flex items-center gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-3.5">
          <div
            className={`h-15 w-15 shrink-0 overflow-hidden rounded-full border-[3px] border-[#FFE5CC] ${
              isSpeaking ? 'boli-speaking-ring' : ''
            }`}
          >
            <img
              src="/src/assets/images/teacher_avatar.jpg"
              alt="Boli-Guru Teacher"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold text-[#E65100]">
              Live Voice Teacher
            </h3>
            <p className="truncate text-xs font-semibold text-[var(--bg-muted)]">
              Class {profile.classLevel} • {board.shortName} • {language.nativeName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSpeak(lastTeacherMsg, language.bcp47, language.englishName)}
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

        {/* Conversation Bubbles */}
        <div
          ref={listRef}
          className="flex min-h-[220px] max-h-[340px] flex-1 flex-col gap-2.5 overflow-y-auto rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-cream)] p-3"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[88%] rounded-[18px] px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === 'teacher'
                  ? 'self-start border border-[var(--bg-border)] bg-[var(--bg-surface)] text-[var(--bg-ink)]'
                  : 'self-end bg-[#E65100] text-white'
              }`}
            >
              {m.text}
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
            <div className="inline-flex items-center gap-2 self-start rounded-[18px] border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-bold text-[#E65100]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Boli-Guru is replying...</span>
            </div>
          )}
        </div>

        {recognitionError && (
          <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
        )}
        {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

        {/* Live Acoustic Waveform when listening */}
        {isListening && (
          <div
            aria-label="Microphone listening"
            className="flex h-12 items-end justify-center gap-1 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-peacock-container)] px-4 py-2"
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

        {/* Input & Voice Controls */}
        <div className="flex flex-col gap-2.5 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
          <input
            type="text"
            value={input}
            disabled={isThinking}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void sendMessage(input);
            }}
            placeholder={`Tell Boli-Guru what you learned today...`}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)] placeholder:text-[var(--bg-muted)] disabled:opacity-60"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!sttSupported || isThinking || isTranscribing}
              onClick={() => {
                if (isListening) {
                  onStopListening();
                } else {
                  onStartListening((spoken) => void sendMessage(spoken));
                }
              }}
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white transition-colors disabled:opacity-50 cursor-pointer ${
                isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
              }`}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isListening ? 'Stop Mic' : isTranscribing ? 'Listening...' : 'Speak'}</span>
            </button>

            <button
              type="button"
              disabled={!input.trim() || isThinking}
              onClick={() => void sendMessage(input)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E65100] px-4 text-sm font-extrabold text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isThinking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isThinking ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. TAKE A TEXTBOOK PHOTO ==================== */
export function TextbookPhotoView({
  profile,
  language,
  board,
  isLoadingSpeech,
  onSpeak,
  onSaveLesson,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  isLoadingSpeech: boolean;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onSaveLesson: (title: string, spokenText: string) => void;
  onBack: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [topic, setTopic] = useState('');
  const [explanation, setExplanation] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setApiError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
        const commaIdx = reader.result.indexOf(',');
        const rawBase64 = commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : '';
        setImageBase64(rawBase64 || null);
        setImageMimeType(file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExplain = async () => {
    if (isAnalyzing) return;
    const cleanTopic = topic.trim();
    if (!imageBase64 && !cleanTopic) {
      setApiError('Please choose a textbook photo or enter a poem/chapter name first.');
      return;
    }

    setApiError(null);
    setIsAnalyzing(true);
    const label =
      cleanTopic || (language.code === 'mr' ? 'पुस्तकाचे पान' : 'Textbook Page Lesson');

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
          boardName: board.fullName,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });

      const data = (await resp.json()) as {explanation?: string; error?: string};
      if (!resp.ok || !data.explanation) {
        throw new Error(data.error || 'Could not analyze the textbook page.');
      }

      const text = data.explanation.trim();
      setExplanation(text);
      onSpeak(text, language.bcp47, language.englishName);
      onSaveLesson(label, text);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to explain textbook page.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader title="Take a Textbook Photo" onBack={onBack} />

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
          <img
            src={previewUrl || '/src/assets/images/story_banner.jpg'}
            alt="Textbook learning illustration"
            referrerPolicy="no-referrer"
            className="h-40 w-full rounded-2xl border border-[var(--bg-border)] object-cover"
          />

          <div>
            <h3 className="font-display text-lg font-bold text-[var(--bg-ink)]">
              Upload a Book Page or Poem
            </h3>
            <p className="text-xs text-[var(--bg-muted)]">
              Voice-over synced to Class {profile.classLevel} • {board.shortName} •{' '}
              {language.nativeName}
            </p>
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E65100]/50 bg-[var(--bg-marigold-container)]/50 px-4 py-3 text-xs font-extrabold text-[var(--bg-on-marigold-container)]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{previewUrl ? 'Change Book Photo' : 'Choose or Capture Book Photo'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleExplain();
            }}
            placeholder="Poem or Chapter name (optional if photo uploaded)"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
          />

          {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void handleExplain()}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#E65100] px-3 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer"
            >
              {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{isAnalyzing ? 'Reading Page...' : 'Explain & Voice-Over'}</span>
            </button>
            <button
              type="button"
              disabled={!explanation || isAnalyzing}
              onClick={() => onSpeak(explanation, language.bcp47, language.englishName)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#00796B] px-3 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
            >
              {isLoadingSpeech ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Read Aloud</span>
            </button>
          </div>

          {explanation && (
            <div className="rounded-2xl bg-[var(--bg-banyan-container)] p-3.5 text-sm leading-relaxed text-[var(--bg-on-banyan-container)]">
              {explanation}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. MY TEXTBOOKS (OFFLINE LIBRARY) ==================== */
export function MyTextbooksView({
  profile,
  board,
  chapters,
  isListening,
  isTranscribing,
  sttSupported,
  recognitionError,
  onClearRecognitionError,
  onToggleDownload,
  onSpeakChapter,
  onQuizChapter,
  onStartVoiceSearch,
  onStopVoiceSearch,
  onBack,
}: {
  profile: StudentProfile;
  board: EducationBoard;
  chapters: TextbookChapter[];
  isListening: boolean;
  isTranscribing: boolean;
  sttSupported: boolean;
  recognitionError: string | null;
  onClearRecognitionError: () => void;
  onToggleDownload: (id: string) => void;
  onSpeakChapter: (chapter: TextbookChapter) => void;
  onQuizChapter: (chapter: TextbookChapter) => void;
  onStartVoiceSearch: (onQuery: (q: string) => void) => void;
  onStopVoiceSearch: () => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState('');

  const filtered = chapters.filter((ch) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      ch.title.toLowerCase().includes(q) ||
      ch.subject.toLowerCase().includes(q) ||
      ch.summary.toLowerCase().includes(q) ||
      ch.type.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader title="My Textbooks" onBack={onBack} />

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        <div className="rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-peacock-container)] p-4">
          <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--bg-on-peacock-container)]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
            <span>
              Class {profile.classLevel} • {board.shortName}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--bg-on-peacock-container)]/80">
            Search poems or stories by typing or speaking, listen offline, or jump straight into a quiz.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search poem, story, chapter..."
              className="flex-1 rounded-2xl border border-[#00796B]/30 bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--bg-ink)]"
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
        </div>

        {recognitionError && (
          <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
        )}

        <div className="flex flex-col gap-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-6 text-center">
              <p className="text-sm font-bold text-[var(--bg-ink)]">
                No chapters matched &ldquo;{query}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="rounded-xl bg-[#00796B] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                Show All Chapters
              </button>
            </div>
          ) : (
            filtered.map((ch) => (
              <article
                key={ch.id}
                className="rounded-[22px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#00796B]">
                      {ch.subject} • {ch.type}
                    </span>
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
                    <span>{ch.downloaded ? 'Offline Ready' : 'Save Offline'}</span>
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--bg-muted)]">
                  {ch.summary}
                </p>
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

/* ==================== 4. PLAY A QUIZ (AUDIO-VISUAL VOICE QUIZ) ==================== */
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
  onBack: () => void;
}) {
  const [topic, setTopic] = useState(initialTopic || 'Plants & Nature');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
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

  const handleStart = async () => {
    if (isGenerating) return;
    const cleanTopic = topic.trim() || 'Plants & Nature';
    setApiError(null);
    setHeardAnswer(null);
    onClearRecognitionError();
    setIsGenerating(true);
    setCompleted(false);
    setScore(0);
    setSelectedIdx(null);

    try {
      const resp = await fetch('/api/quiz', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: cleanTopic,
          classLevel: profile.classLevel,
          boardName: board.fullName,
          languageName: language.englishName,
          languageNative: language.nativeName,
        }),
      });

      const data = (await resp.json()) as {questions?: QuizQuestion[]; error?: string};
      if (!resp.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Unable to generate quiz questions right now.');
      }

      setQuestions(data.questions);
      setIndex(0);
      setSelectedIdx(null);
      speakQuestionAndOptions(data.questions[0]);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to start quiz.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedIdx !== null) return;
    setSelectedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      setScore((prev) => prev + 1);
      onAwardStars(2);
      onSpeak(`${language.praise} ${current.explanation}`, language.bcp47, language.englishName);
    } else {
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
      onSpeak(
        `${language.praise} ${profile.childName}! You got ${score} out of ${questions.length} right!`,
        language.bcp47,
        language.englishName,
      );
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader
        title="Play a Quiz"
        onBack={onBack}
        rightSlot={
          <div className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-[var(--bg-turmeric-container)] px-2.5 py-1 font-display text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums">
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{profile.stars}</span>
          </div>
        }
      />

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
          <div className="flex items-center gap-3">
            <div
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-full border-[3px] border-[#F3D8FA] ${
                isSpeaking ? 'boli-speaking-ring' : ''
              }`}
            >
              <img
                src="/src/assets/images/teacher_avatar.jpg"
                alt="Boli-Guru Quiz Teacher"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#8E24AA]">
                Audio-Visual Quiz
              </h3>
              <p className="text-xs text-[var(--bg-muted)]">
                Class {profile.classLevel} • {board.shortName} • {language.nativeName}
              </p>
            </div>
          </div>

          <input
            type="text"
            value={topic}
            disabled={isGenerating}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleStart();
            }}
            placeholder="Book story or poem topic"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
          />

          {apiError && <InlineAlert message={apiError} onDismiss={() => setApiError(null)} />}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleStart()}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#8E24AA] px-3 text-sm font-extrabold text-white disabled:opacity-60 cursor-pointer"
            >
              {isGenerating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {isGenerating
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

        {recognitionError && (
          <InlineAlert message={recognitionError} onDismiss={onClearRecognitionError} />
        )}

        {completed && questions.length > 0 && (
          <div className="flex flex-col items-center gap-3 rounded-[24px] border border-amber-500/35 bg-[var(--bg-turmeric-container)] p-5 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-amber-500 text-white shadow-sm">
              <Trophy className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="font-display text-xl font-bold text-[var(--bg-on-turmeric-container)]">
              {language.praise}
            </h3>
            <p className="text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums">
              Score: {score} / {questions.length} Correct • +{score * 2} Stars Earned
            </p>
            <button
              type="button"
              onClick={() => void handleStart()}
              className="mt-1 min-h-[46px] rounded-2xl bg-[#8E24AA] px-6 text-sm font-extrabold text-white cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}

        {current && (
          <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#8E24AA] tabular-nums">
              <span>
                Question {index + 1} of {questions.length}
              </span>
              {sttSupported && selectedIdx === null && (
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={() =>
                    isListening ? onStopListening() : onStartListening(handleVoiceAnswer)
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-white disabled:opacity-60 cursor-pointer ${
                    isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
                  }`}
                >
                  {isTranscribing ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3 w-3" aria-hidden="true" />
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

            {heardAnswer && selectedIdx === null && (
              <p className="text-[11px] font-semibold text-[var(--bg-muted)]">
                Heard: &ldquo;{heardAnswer}&rdquo; — say A, B, C, or D (अ/ब/क/ड) or tap an option.
              </p>
            )}

            <h3 className="font-display text-lg font-bold leading-snug text-[var(--bg-ink)]">
              {current.question}
            </h3>

            <div className="flex flex-col gap-2">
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
                  <button
                    key={`${current.id}-${idx}`}
                    type="button"
                    onClick={() => handleSelectOption(idx)}
                    className={`flex min-h-[50px] w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-bold transition-colors cursor-pointer ${stateClass}`}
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
                );
              })}
            </div>

            {selectedIdx !== null && (
              <>
                <div className="rounded-2xl bg-[var(--bg-banyan-container)] p-3 text-xs font-semibold leading-relaxed text-[var(--bg-on-banyan-container)]">
                  {current.explanation}
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="min-h-[48px] rounded-2xl bg-[#00796B] px-4 text-sm font-extrabold text-white cursor-pointer"
                >
                  {index + 1 < questions.length ? 'Next Question →' : 'Finish Quiz & Celebrate'}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== 5. MY LEARNING PROGRESS ==================== */
export function LearningProgressView({
  profile,
  board,
  lessons,
  onSpeak,
  onBack,
}: {
  profile: StudentProfile;
  board: EducationBoard;
  lessons: OfflineLessonRecord[];
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <SubScreenHeader title="My Learning Progress" onBack={onBack} />

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        <div className="rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
          <h3 className="font-display text-xl font-bold text-[var(--bg-ink)]">
            {profile.childName}&apos;s Learning Journey
          </h3>
          <div className="mt-2.5 rounded-2xl bg-[var(--bg-turmeric-container)] p-3.5 text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums">
            Class {profile.classLevel} ({board.shortName}) • ⭐ {profile.stars} Stars Earned •{' '}
            {profile.sessionsCompleted} Sessions Completed
          </div>
        </div>

        <div className="rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
          <h3 className="font-display text-base font-bold text-[var(--bg-ink)]">
            Saved Offline Audio Pack
          </h3>
          {lessons.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--bg-muted)]">
              Lessons from Talk Live and Textbook Photo are automatically cached here for offline revision.
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5">
              {lessons.map((lesson) => {
                const lessonLang = BOLI_LANGUAGES.find((l) => l.code === lesson.languageCode);
                return (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[var(--bg-ink)]">
                        {lesson.title}
                      </div>
                      <div className="text-[11px] text-[var(--bg-muted)]">
                        Class {lesson.classLevel} • {lesson.boardShort}
                        {lessonLang ? ` • ${lessonLang.nativeName}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSpeak(lesson.spokenText, lessonLang?.bcp47, lessonLang?.englishName)
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E65100] px-3 py-2 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Listen</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 6. PARENT MODE ==================== */
export function ParentModeView({
  profile,
  language,
  board,
  toastMessage,
  isLoadingSpeech,
  onSpeak,
  onOpenEditDialog,
  onResetAllData,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  toastMessage?: string;
  isLoadingSpeech: boolean;
  onSpeak: (text: string, bcp47?: string, languageName?: string) => void;
  onOpenEditDialog: () => void;
  onResetAllData: () => void;
  onBack: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = `${profile.childName} is studying in Class ${profile.classLevel} (${board.fullName}) with ${profile.sessionsCompleted} completed lessons and ${profile.stars} stars earned. Voice explanations, textbook analysis, and quizzes are synced to Class ${profile.classLevel} and ${board.shortName}.`;

  const handleUnlock = () => {
    if (pin.trim() === '1234') {
      setUnlocked(true);
      setError('');
      setPin('');
    } else {
      setError('Incorrect PIN. Use demo PIN 1234 to unlock Parent Mode.');
    }
  };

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

      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-1">
        {!unlocked ? (
          <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-[#00796B]">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <span>Guardian PIN Lock</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--bg-muted)]">
              Parent Mode keeps weekly progress reports, Class/Board edits, and privacy settings safe for guardians. (Demo PIN: <strong>1234</strong>)
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleUnlock();
              }}
              placeholder="Enter 4-digit PIN (1234)"
              className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-4 py-3 text-center font-mono text-base font-bold tracking-[0.3em] text-[var(--bg-ink)]"
            />
            {error && <p className="text-xs font-bold text-[#C62828]">{error}</p>}
            <button
              type="button"
              onClick={handleUnlock}
              className="min-h-[48px] rounded-2xl bg-[#00796B] px-4 text-sm font-extrabold text-white cursor-pointer"
            >
              Unlock Parent Mode
            </button>
          </div>
        ) : (
          <>
            {toastMessage && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#2E7D32]/30 bg-[var(--bg-banyan-container)] px-3.5 py-2.5 text-xs font-bold text-[var(--bg-on-banyan-container)]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D32]" aria-hidden="true" />
                <span>{toastMessage}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
              <h3 className="font-display text-lg font-bold text-[#00796B]">Weekly Report</h3>
              <p className="text-sm leading-relaxed text-[var(--bg-ink)]">{summary}</p>
              <button
                type="button"
                onClick={() => onSpeak(summary, 'en-IN', 'English')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E65100] px-4 text-sm font-extrabold text-white cursor-pointer"
              >
                {isLoadingSpeech ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Listen to Audio Summary</span>
              </button>
              <div className="rounded-2xl bg-[var(--bg-banyan-container)] p-3 text-xs leading-relaxed text-[var(--bg-on-banyan-container)]">
                <strong>Doing Well In:</strong> Listening to stories &amp; Class {profile.classLevel}{' '}
                vocabulary
              </div>
              <div className="rounded-2xl bg-[var(--bg-turmeric-container)] p-3 text-xs leading-relaxed text-[var(--bg-on-turmeric-container)]">
                <strong>Simple Ways to Help at Home:</strong> Ask {profile.childName} to retell
                today&apos;s poem or chapter in 3 simple sentences after school.
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
              <h3 className="font-display text-lg font-bold text-[var(--bg-ink)]">
                Child Privacy &amp; Account
              </h3>
              <p className="text-xs font-bold text-[#2E7D32]">
                Student: {profile.childName} (Class {profile.classLevel} • {board.shortName} •{' '}
                {language.nativeName}) • Guardian Consent Verified ✓
              </p>
              <p className="text-xs leading-relaxed text-[var(--bg-muted)]">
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
                <div className="flex flex-col gap-2 rounded-2xl border border-[#C62828]/35 bg-[#FFDAD6]/60 p-3">
                  <p className="text-xs font-bold text-[#8C1D18]">
                    Reset student profile, stars, and saved offline lessons?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[40px] rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllData();
                        setConfirmReset(false);
                      }}
                      className="min-h-[40px] rounded-xl bg-[#C62828] text-xs font-extrabold text-white cursor-pointer"
                    >
                      Confirm Reset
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
                      onBack();
                    }}
                    className="min-h-[46px] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
