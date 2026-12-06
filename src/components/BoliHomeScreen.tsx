import {
  AudioLines,
  BarChart3,
  BookOpen,
  Camera,
  HelpCircle,
  Landmark,
  Languages,
  Loader2,
  RotateCcw,
  Square,
  Star,
  Users,
  Volume2,
} from 'lucide-react';
import {BoliLanguage, EducationBoard, StudentProfile} from '../data/boliGuruData';
import teacherAvatarImg from '../assets/images/teacher_avatar.jpg';

export type BoliScreen =
  | 'home'
  | 'live'
  | 'textbook'
  | 'textbooks'
  | 'quiz'
  | 'progress'
  | 'parent';

interface BoliHomeScreenProps {
  profile: StudentProfile;
  language: BoliLanguage;
  board: EducationBoard;
  downloadedCount: number;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  lastSpokenText: string;
  onOpenBoardPicker: () => void;
  onOpenLanguagePicker: () => void;
  onSpeakGreeting: () => void;
  onStopSpeaking: () => void;
  onReplayLastSpoken: () => void;
  onNavigate: (screen: BoliScreen) => void;
}

export function BoliHomeScreen({
  profile,
  language,
  board,
  downloadedCount,
  isSpeaking,
  isLoadingSpeech,
  lastSpokenText,
  onOpenBoardPicker,
  onOpenLanguagePicker,
  onSpeakGreeting,
  onStopSpeaking,
  onReplayLastSpoken,
  onNavigate,
}: BoliHomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pb-10 pt-4 sm:gap-5 sm:px-6 md:py-7 lg:gap-6 lg:px-8">
      {/* Student Profile Summary Bar (full header on phone; compact student context bar on tablet/desktop since Top Bar handles nav) */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {/* Star Counter */}
          <div
            title="Stars earned"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-[var(--bg-turmeric-container)] px-3 py-1.5 font-display text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums sm:text-base"
          >
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{profile.stars}</span>
          </div>

          {/* Student Name + Class + Board */}
          <div className="flex min-w-0 flex-col items-start sm:flex-row sm:items-center sm:gap-3">
            <div className="max-w-[200px] truncate font-display text-base font-bold leading-tight text-[var(--bg-ink)] sm:max-w-none sm:text-lg">
              {profile.childName} · Class {profile.classLevel}
            </div>
            <button
              type="button"
              onClick={onOpenBoardPicker}
              title="Change school education board"
              className="mt-0.5 inline-flex max-w-[200px] items-center gap-1.5 rounded-lg bg-[var(--bg-peacock-container)] px-2.5 py-1 text-xs font-bold text-[var(--bg-peacock)] transition-colors hover:opacity-90 sm:mt-0 sm:max-w-none cursor-pointer"
            >
              <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{board.shortName}</span>
            </button>
          </div>
        </div>

        {/* Mobile-Only Right Controls (Tablet/Desktop has these in the persistent Top Website Bar) */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={onOpenLanguagePicker}
            title="Change language"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E65100]/35 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--bg-ink)] shadow-xs cursor-pointer"
          >
            <Languages className="h-4 w-4 shrink-0 text-[#E65100]" aria-hidden="true" />
            <span className="whitespace-nowrap">{language.nativeName}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('parent')}
            aria-label="Parent Mode"
            title="Parent Mode"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--bg-border)] bg-[var(--bg-surface)] text-[#00796B] cursor-pointer"
          >
            <Users className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* HERO ROW: Side-by-side 12-col split on desktop (Teacher Greeting + Talk Live Primary CTA) */}
      <section className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12 lg:gap-6">
        {/* HERO PRIMARY CARD: Talk Live with Boli-Guru */}
        <button
          type="button"
          onClick={() => onNavigate('live')}
          className="order-2 flex w-full flex-col justify-center rounded-[28px] px-5 py-6 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 active:scale-[0.99] sm:px-7 sm:py-7 lg:order-1 lg:col-span-7 cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, #E65100 0%, #FF6F00 55%, #FF8F00 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-4 sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold tracking-wide text-white/90">
                Live Voice · Class {profile.classLevel} · {board.shortName}
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl">
                Talk Live with Boli-Guru
              </h1>
              <p className="mt-1.5 text-sm leading-snug text-white/90 sm:text-base">
                Speak any story, poem, or lesson in {language.nativeName}
              </p>
            </div>
            <div
              aria-hidden="true"
              className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full bg-white text-[#E65100] shadow-md sm:h-20 sm:w-20"
            >
              <AudioLines className="h-9 w-9 sm:h-10 sm:w-10" />
            </div>
          </div>
        </button>

        {/* Friendly AI Teacher Greeting Card + Playback Bar */}
        <div className="order-1 flex flex-col justify-between gap-3 rounded-[28px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6 lg:order-2 lg:col-span-5">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div
              className={`h-[76px] w-[76px] shrink-0 overflow-hidden rounded-full border-[3px] border-[#FFE5CC] bg-[#FFE5CC] transition-all sm:h-[88px] sm:w-[88px] ${
                isSpeaking ? 'boli-speaking-ring' : ''
              }`}
            >
              <img
                src={teacherAvatarImg}
                alt="Boli-Guru Teacher"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold leading-snug text-[#E65100] sm:text-2xl">
                {language.greeting}
              </h2>
              <p className="mt-0.5 text-sm font-semibold leading-snug text-[var(--bg-ink)] sm:text-[15px]">
                {language.whatLearnedPrompt}
              </p>
            </div>

            <button
              type="button"
              onClick={onSpeakGreeting}
              aria-label="Listen to Boli-Guru greeting"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[#E65100] transition-colors hover:bg-[#FFE5CC]/60 cursor-pointer"
            >
              {isLoadingSpeech ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>

          {(isLoadingSpeech || isSpeaking || lastSpokenText) && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E65100]/20 bg-[var(--bg-cream)] px-3.5 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <span className="font-bold text-[#E65100]">
                  {isLoadingSpeech
                    ? 'Preparing Boli-Guru Voice...'
                    : isSpeaking
                      ? 'Boli-Guru Speaking'
                      : 'Last Spoken'}
                </span>
                <p className="truncate text-[var(--bg-muted)]">{lastSpokenText}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {isSpeaking || isLoadingSpeech ? (
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#C62828] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onReplayLastSpoken}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#FFE5CC] px-3 py-1.5 text-xs font-bold text-[#4A1900] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* FEATURED 2-COLUMN ROW: Take a Textbook Photo + My Textbooks */}
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:gap-5">
        <button
          type="button"
          onClick={() => onNavigate('textbook')}
          className="flex w-full items-center gap-4 rounded-[24px] border border-[#E65100]/25 bg-[var(--bg-marigold-container)] p-4.5 text-left shadow-xs transition-transform hover:-translate-y-0.5 sm:p-5 cursor-pointer"
        >
          <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-2xl bg-[#E65100] text-white">
            <Camera className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-bold leading-snug text-[var(--bg-on-marigold-container)] sm:text-xl">
              Take a Textbook Photo
            </h3>
            <p className="mt-0.5 text-xs leading-snug text-[var(--bg-on-marigold-container)]/85 sm:text-sm">
              Voice-over, Class {profile.classLevel} ({board.shortName}) explanations, stories &amp; oral quiz
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('textbooks')}
          className="flex w-full items-center gap-4 rounded-[24px] border border-[#00796B]/25 bg-[var(--bg-peacock-container)] p-4.5 text-left shadow-xs transition-transform hover:-translate-y-0.5 sm:p-5 cursor-pointer"
        >
          <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-2xl bg-[#00796B] text-white">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3 className="font-display text-lg font-bold leading-snug text-[var(--bg-on-peacock-container)] sm:text-xl">
                My Textbooks
              </h3>
              {downloadedCount > 0 && (
                <span className="text-xs font-extrabold text-[#00796B] tabular-nums">
                  · {downloadedCount} Offline
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs leading-snug text-[var(--bg-on-peacock-container)]/85 sm:text-sm">
              Download Class {profile.classLevel} ({board.shortName}) books &amp; search any poem or story offline
            </p>
          </div>
        </button>
      </section>

      {/* SYMMETRICAL 3-TILE ROW on Desktop (2+1 on mobile/tablet): Play a Quiz, Learning Progress, Parent Mode */}
      <section className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:gap-5">
        <button
          type="button"
          onClick={() => onNavigate('quiz')}
          className="flex min-h-[152px] flex-col justify-between rounded-[24px] border border-[#8E24AA]/22 bg-[var(--bg-berry-container)] p-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 sm:p-5 cursor-pointer"
        >
          <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#8E24AA] text-white">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h3 className="font-display text-[17px] font-bold leading-tight text-[var(--bg-on-berry-container)] sm:text-lg">
              Play a Quiz
            </h3>
            <p className="mt-1 text-xs leading-snug text-[var(--bg-on-berry-container)]/80 sm:text-[13px]">
              Book photo story/poem quiz · Tap or speak
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="flex min-h-[152px] flex-col justify-between rounded-[24px] border border-[#B45309]/22 bg-[var(--bg-turmeric-container)] p-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 sm:p-5 cursor-pointer"
        >
          <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#B45309] text-white">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <h3 className="font-display text-[17px] font-bold leading-tight text-[var(--bg-on-turmeric-container)] sm:text-lg">
              My Learning Progress
            </h3>
            <p className="mt-1 text-xs leading-snug text-[var(--bg-on-turmeric-container)]/80 tabular-nums sm:text-[13px]">
              {profile.sessionsCompleted} lessons &amp; offline pack
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('parent')}
          className="col-span-2 flex min-h-[96px] items-center gap-4 rounded-[24px] border border-[#00796B]/30 bg-[var(--bg-surface)] p-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 md:col-span-1 md:min-h-[152px] md:flex-col md:items-start md:justify-between md:gap-0 sm:p-5 cursor-pointer"
        >
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[#00796B] text-white">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 md:mt-3 md:flex-none">
            <h3 className="font-display text-[17px] font-bold leading-tight text-[var(--bg-ink)] sm:text-lg">
              Parent Mode
            </h3>
            <p className="mt-1 text-xs leading-snug text-[var(--bg-muted)] sm:text-[13px]">
              Weekly audio report, privacy controls &amp; PIN lock
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
