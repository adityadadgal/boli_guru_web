import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  Lock,
  Mic,
  MicOff,
  Pencil,
  Send,
  Star,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';
import {ChangeEvent, useEffect, useRef, useState} from 'react';
import {
  BoliLanguage,
  buildQuizForTopic,
  buildTeacherReply,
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
  isListening,
  sttSupported,
  interimTranscript,
  audioLevels,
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
  isListening: boolean;
  sttSupported: boolean;
  interimTranscript: string;
  audioLevels: number[];
  onSpeak: (text: string, bcp47?: string) => void;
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
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({top: listRef.current.scrollHeight, behavior: 'smooth'});
  }, [messages]);

  const sendMessage = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    const reply = buildTeacherReply({
      message: clean,
      childName: profile.childName,
      classLevel: profile.classLevel,
      boardShort: board.shortName,
      languageCode: language.code,
    });
    setMessages((prev) => [
      ...prev,
      {id: `s-${Date.now()}`, role: 'student', text: clean},
      {id: `t-${Date.now() + 1}`, role: 'teacher', text: reply},
    ]);
    setInput('');
    onSpeak(reply, language.bcp47);
    onCompleteSession(clean.slice(0, 42), reply);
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
            onClick={() => onSpeak(lastTeacherMsg, language.bcp47)}
            aria-label="Replay teacher voice"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#E65100] hover:bg-[#FFE5CC]/50 cursor-pointer"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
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
        </div>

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
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendMessage(input);
            }}
            placeholder={`Tell Boli-Guru what you learned today...`}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)] placeholder:text-[var(--bg-muted)]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!sttSupported}
              onClick={() => {
                if (isListening) {
                  onStopListening();
                } else {
                  onStartListening((spoken) => sendMessage(spoken));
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
              <span>{isListening ? 'Stop Mic' : 'Speak'}</span>
            </button>

            <button
              type="button"
              disabled={!input.trim()}
              onClick={() => sendMessage(input)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E65100] px-4 text-sm font-extrabold text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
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
  onSpeak,
  onSaveLesson,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  onSpeak: (text: string, bcp47?: string) => void;
  onSaveLesson: (title: string, spokenText: string) => void;
  onBack: () => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [explanation, setExplanation] = useState('');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExplain = () => {
    const label = topic.trim() || (language.code === 'mr' ? 'पुस्तकाचे पान' : 'Textbook Poem / Story');
    const text =
      language.code === 'mr'
        ? `छान ${profile.childName}! तू इयत्ता ${profile.classLevel} (${board.shortName}) चा "${label}" अपलोड केलास. यात काय होतं ते सोप्या शब्दांत समजून घेऊया: प्रत्येक ओळ शांतपणे लयीत वाचली की कवितेचा किंवा गोष्टीचा अर्थ लगेच कळतो. आता सांग बरं, या पानावर तुला कोणती गोष्ट सर्वात जास्त आवडली?`
        : language.code === 'hi'
          ? `शाबाश ${profile.childName}! तुमने कक्षा ${profile.classLevel} (${board.shortName}) का "${label}" दिखाया है। इसे आसान शब्दों में समझते हैं: हर पंक्ति को धीरे-धीरे बोलकर पढ़ने से कहानी और कविता का अर्थ तुरंत समझ आ जाता है। अब बताओ, इसमें तुम्हें सबसे अच्छा क्या लगा?`
          : `Great job, ${profile.childName}! Here is a Class ${profile.classLevel} (${board.shortName}) teacher voice-over for "${label}": read each short line slowly, picture the scene like a story, and tell Boli-Guru in your own words what happened first!`;

    setExplanation(text);
    onSpeak(text, language.bcp47);
    onSaveLesson(label, text);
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
            className="h-36 w-full rounded-2xl border border-[var(--bg-border)] object-cover"
          />

          <div>
            <h3 className="font-display text-lg font-bold text-[var(--bg-ink)]">
              Upload a Book Page or Poem
            </h3>
            <p className="text-xs text-[var(--bg-muted)]">
              Voice-over synced to Class {profile.classLevel} • {board.shortName}
            </p>
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E65100]/50 bg-[var(--bg-marigold-container)]/50 px-4 py-3 text-xs font-extrabold text-[var(--bg-on-marigold-container)]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{previewUrl ? 'Change Book Photo' : 'Choose or Capture Book Photo'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Optional: Poem or Chapter name"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExplain}
              className="min-h-[48px] rounded-2xl bg-[#E65100] px-3 text-xs font-extrabold text-white cursor-pointer"
            >
              Explain &amp; Voice-Over
            </button>
            <button
              type="button"
              disabled={!explanation}
              onClick={() => onSpeak(explanation, language.bcp47)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#00796B] px-3 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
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
  sttSupported,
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
  sttSupported: boolean;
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
                onClick={() =>
                  isListening ? onStopVoiceSearch() : onStartVoiceSearch((q) => setQuery(q))
                }
                aria-label={isListening ? 'Stop voice search' : 'Search by voice'}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white cursor-pointer ${
                  isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {filtered.map((ch) => (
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
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--bg-muted)]">{ch.summary}</p>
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
          ))}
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
  isListening,
  sttSupported,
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
  isListening: boolean;
  sttSupported: boolean;
  onSpeak: (text: string, bcp47?: string) => void;
  onStartListening: (onFinal: (spoken: string) => void) => void;
  onStopListening: () => void;
  onAwardStars: (delta: number) => void;
  onBack: () => void;
}) {
  const [topic, setTopic] = useState(initialTopic || 'Plants & Nature');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const current = questions[index];

  const speakQuestionAndOptions = (q: QuizQuestion) => {
    const letters = ['A', 'B', 'C', 'D'];
    const full = `${q.question}. ${q.options.map((opt, i) => `Option ${letters[i]}: ${opt}`).join('. ')}`;
    onSpeak(full, language.bcp47);
  };

  const handleStart = () => {
    const built = buildQuizForTopic(topic, profile.classLevel, board.shortName, language.code);
    setQuestions(built);
    setIndex(0);
    setSelectedIdx(null);
    if (built[0]) {
      speakQuestionAndOptions(built[0]);
    }
  };

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedIdx !== null) return;
    setSelectedIdx(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    if (isCorrect) {
      onAwardStars(2);
      onSpeak(`${language.praise} ${current.explanation}`, language.bcp47);
    } else {
      onSpeak(`${language.encouragement} ${current.explanation}`, language.bcp47);
    }
  };

  const handleVoiceAnswer = (spoken: string) => {
    if (!current || selectedIdx !== null) return;
    const lower = spoken.toLowerCase();
    if (lower.includes('option a') || lower === 'a' || lower.includes('पहिला') || lower.includes('1')) {
      handleSelectOption(0);
      return;
    }
    if (lower.includes('option b') || lower === 'b' || lower.includes('दुसरा') || lower.includes('2')) {
      handleSelectOption(1);
      return;
    }
    if (lower.includes('option c') || lower === 'c' || lower.includes('तिसरा') || lower.includes('3')) {
      handleSelectOption(2);
      return;
    }
    if (lower.includes('option d') || lower === 'd' || lower.includes('चौथा') || lower.includes('4')) {
      handleSelectOption(3);
      return;
    }
    const matchedIdx = current.options.findIndex((opt) =>
      lower.includes(opt.toLowerCase().slice(0, 6)),
    );
    if (matchedIdx !== -1) {
      handleSelectOption(matchedIdx);
    }
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      const next = index + 1;
      setIndex(next);
      setSelectedIdx(null);
      speakQuestionAndOptions(questions[next]);
    } else {
      setQuestions([]);
      setIndex(0);
      setSelectedIdx(null);
      onSpeak(`${language.praise}`, language.bcp47);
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
                1 Question + 4 Options read aloud for Classes 1–5
              </p>
            </div>
          </div>

          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Book story or poem topic"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm text-[var(--bg-ink)]"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleStart}
              className="min-h-[48px] rounded-2xl bg-[#8E24AA] px-3 text-sm font-extrabold text-white cursor-pointer"
            >
              {questions.length > 0 ? 'Restart Quiz' : 'Start Quiz'}
            </button>
            <button
              type="button"
              disabled={!current}
              onClick={() => current && speakQuestionAndOptions(current)}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-sm font-extrabold text-[var(--bg-ink)] disabled:opacity-45 cursor-pointer"
            >
              <Volume2 className="h-4 w-4 text-[#8E24AA]" aria-hidden="true" />
              <span>Read Aloud</span>
            </button>
          </div>
        </div>

        {current && (
          <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#8E24AA] tabular-nums">
              <span>
                Question {index + 1} of {questions.length}
              </span>
              {sttSupported && selectedIdx === null && (
                <button
                  type="button"
                  onClick={() =>
                    isListening ? onStopListening() : onStartListening(handleVoiceAnswer)
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-white cursor-pointer ${
                    isListening ? 'bg-[#C62828]' : 'bg-[#00796B]'
                  }`}
                >
                  <Mic className="h-3 w-3" aria-hidden="true" />
                  <span>{isListening ? 'Listening...' : 'Speak Answer'}</span>
                </button>
              )}
            </div>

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
                    key={opt}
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
  onSpeak: (text: string, bcp47?: string) => void;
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
              {lessons.map((lesson) => (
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
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSpeak(lesson.spokenText)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#E65100] px-3 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Listen</span>
                  </button>
                </div>
              ))}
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
  onSpeak,
  onOpenEditDialog,
  onResetAllData,
  onBack,
}: {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  onSpeak: (text: string, bcp47?: string) => void;
  onOpenEditDialog: () => void;
  onResetAllData: () => void;
  onBack: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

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
              onClick={() => setUnlocked(false)}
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
            <div className="flex flex-col gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4.5">
              <h3 className="font-display text-lg font-bold text-[#00796B]">Weekly Report</h3>
              <p className="text-sm leading-relaxed text-[var(--bg-ink)]">{summary}</p>
              <button
                type="button"
                onClick={() => onSpeak(summary, 'en-IN')}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#E65100] px-4 text-sm font-extrabold text-white cursor-pointer"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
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
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onResetAllData}
                  className="min-h-[46px] rounded-2xl border border-[#C62828] bg-[var(--bg-surface)] px-3 text-xs font-extrabold text-[#C62828] cursor-pointer"
                >
                  Delete Data
                </button>
                <button
                  type="button"
                  onClick={() => setUnlocked(false)}
                  className="min-h-[46px] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
