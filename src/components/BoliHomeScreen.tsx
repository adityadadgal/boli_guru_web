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
    <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-[18px] pb-6 pt-4">
      {/* Top Bar: Exact HomeScreen.kt (Star Pill + Name/Class/Board + Language Pill + Parent Icon) */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {/* Star Pill */}
          <div
            title="Stars earned"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/45 bg-[var(--bg-turmeric-container)] px-2.5 py-1.5 font-display text-sm font-bold text-[var(--bg-on-turmeric-container)] tabular-nums"
          >
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{profile.stars}</span>
          </div>

          {/* Student Name + Class + Board Chip */}
          <div className="flex min-w-0 flex-col items-start">
            <div className="max-w-[160px] truncate font-display text-[15.5px] font-bold leading-tight text-[var(--bg-ink)]">
              {profile.childName} • Class {profile.classLevel}
            </div>
            <button
              type="button"
              onClick={onOpenBoardPicker}
              title="Change school education board"
              className="mt-0.5 inline-flex max-w-[175px] items-center gap-1 rounded-full bg-[var(--bg-peacock-container)] px-2 py-0.5 text-[11px] font-bold text-[var(--bg-peacock)] cursor-pointer"
            >
              <Landmark className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{board.shortName}</span>
            </button>
          </div>
        </div>

        {/* Right Controls: Language Pill + Parent Circle */}
        <div className="flex shrink-0 items-center gap-2">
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

      {/* Friendly AI Teacher Greeting Card */}
      <div className="flex items-center gap-3.5 rounded-[28px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 shadow-sm">
        <div
          className={`h-[80px] w-[80px] shrink-0 overflow-hidden rounded-full border-[3px] border-[#FFE5CC] bg-[#FFE5CC] transition-all ${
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
          <h2 className="font-display text-xl font-bold leading-snug text-[#E65100]">
            {language.greeting}
          </h2>
          <p className="mt-0.5 text-[14.5px] font-semibold leading-snug text-[var(--bg-ink)]">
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

      {/* VoicePlaybackControlBar (Matches HomeScreen.kt) */}
      {(isLoadingSpeech || isSpeaking || lastSpokenText) && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E65100]/25 bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs">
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

      {/* HERO PRIMARY CARD: Talk Live with Boli-Guru */}
      <button
        type="button"
        onClick={() => onNavigate('live')}
        className="w-full rounded-[30px] px-5 py-5 text-left text-white shadow-lg transition-transform active:scale-[0.99] cursor-pointer"
        style={{
          background: 'linear-gradient(135deg, #E65100 0%, #FF6F00 55%, #FF8F00 100%)',
        }}
      >
        <div className="flex items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1">
            <span className="inline-block max-w-full truncate rounded-full bg-white/20 px-2.5 py-1 text-[10.5px] font-extrabold tracking-wide text-white">
              LIVE VOICE • CLASS {profile.classLevel} • {board.shortName.toUpperCase()}
            </span>
            <h1 className="mt-2 font-display text-[22px] font-bold leading-tight text-white">
              Talk Live with Boli-Guru
            </h1>
            <p className="mt-1 text-[13.5px] leading-snug text-white/90">
              Speak any story, poem, or lesson in {language.nativeName}
            </p>
          </div>
          <div
            aria-hidden="true"
            className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full bg-white text-[#E65100] shadow-md"
          >
            <AudioLines className="h-9 w-9" />
          </div>
        </div>
      </button>

      {/* FEATURED CARD 1: Take a Textbook Photo */}
      <button
        type="button"
        onClick={() => onNavigate('textbook')}
        className="flex w-full items-center gap-3.5 rounded-[24px] border border-[#E65100]/25 bg-[var(--bg-marigold-container)] px-4.5 py-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-[#E65100] text-white">
          <Camera className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] font-bold leading-snug text-[var(--bg-on-marigold-container)]">
            Take a Textbook Photo
          </h3>
          <p className="mt-0.5 text-xs leading-snug text-[var(--bg-on-marigold-container)]/85">
            Voice-over, Class {profile.classLevel} ({board.shortName}) videos &amp; 10s–30s AI Video Creator
          </p>
        </div>
      </button>

      {/* FEATURED CARD 2: My Textbooks */}
      <button
        type="button"
        onClick={() => onNavigate('textbooks')}
        className="flex w-full items-center gap-3.5 rounded-[24px] border border-[#00796B]/25 bg-[var(--bg-peacock-container)] px-4.5 py-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-2xl bg-[#00796B] text-white">
          <BookOpen className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-[17px] font-bold leading-snug text-[var(--bg-on-peacock-container)]">
              My Textbooks
            </h3>
            {downloadedCount > 0 && (
              <span className="rounded-full bg-[#00796B] px-2 py-0.5 text-[10.5px] font-extrabold text-white tabular-nums">
                {downloadedCount} Offline
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-snug text-[var(--bg-on-peacock-container)]/85">
            Download Class {profile.classLevel} ({board.shortName}) books &amp; search any poem or story offline
          </p>
        </div>
      </button>

      {/* BALANCED 2-TILE ROW: Play a Quiz + My Learning Progress */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('quiz')}
          className="flex min-h-[148px] flex-col justify-between rounded-[24px] border border-[#8E24AA]/22 bg-[var(--bg-berry-container)] p-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#8E24AA] text-white">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-2.5">
            <h3 className="font-display text-[16.5px] font-bold leading-tight text-[var(--bg-on-berry-container)]">
              Play a Quiz
            </h3>
            <p className="mt-1 text-xs leading-snug text-[var(--bg-on-berry-container)]/80">
              Book photo story/poem quiz • Tap or speak
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('progress')}
          className="flex min-h-[148px] flex-col justify-between rounded-[24px] border border-[#B45309]/22 bg-[var(--bg-turmeric-container)] p-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#B45309] text-white">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="mt-2.5">
            <h3 className="font-display text-[16.5px] font-bold leading-tight text-[var(--bg-on-turmeric-container)]">
              My Learning Progress
            </h3>
            <p className="mt-1 text-xs leading-snug text-[var(--bg-on-turmeric-container)]/80 tabular-nums">
              {profile.sessionsCompleted} lessons &amp; offline pack
            </p>
          </div>
        </button>
      </div>

      {/* FULL-WIDTH CARD: Parent Mode */}
      <button
        type="button"
        onClick={() => onNavigate('parent')}
        className="flex w-full items-center gap-3.5 rounded-[24px] border border-[#00796B]/30 bg-[var(--bg-surface)] px-4.5 py-4 text-left shadow-xs transition-transform hover:-translate-y-0.5 cursor-pointer"
      >
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[#00796B] text-white">
          <Users className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[17px] font-bold leading-snug text-[var(--bg-ink)]">
            Parent Mode
          </h3>
          <p className="mt-0.5 text-xs text-[var(--bg-muted)]">
            Weekly audio report, privacy controls &amp; PIN lock
          </p>
        </div>
      </button>
    </div>
  );
}
