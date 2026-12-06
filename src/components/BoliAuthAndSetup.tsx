import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Landmark,
  Languages,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import storyBannerImg from '../assets/images/story_banner.jpg';
import teacherAvatarImg from '../assets/images/teacher_avatar.jpg';
import {
  ALL_INDIAN_BOARDS,
  BoliLanguage,
  EducationBoard,
  findLanguageByCode,
} from '../data/boliGuruData';
import {BoardPickerSheet, LanguagePickerSheet} from './BoliSheets';

function defaultBoardCodeForLanguage(langCode: string): string {
  const map: Record<string, string> = {
    mr: 'MSBSHSE',
    hi: 'CBSE',
    en: 'CBSE',
    gu: 'GSEB',
    bn: 'WBBSE',
    ta: 'TNSCERT',
    te: 'BSEAP',
    kn: 'KSEAB',
    ml: 'KERALA_SCERT',
    pa: 'PSEB',
    or: 'BSE_ODISHA',
    as: 'SEBA',
    ur: 'UPMSP',
  };
  return map[langCode] || 'CBSE';
}

/* ==================== 1. AUTH SCREEN (Exact AuthScreen in AuthAndSetupScreens.kt) ==================== */
export function AuthScreen({
  isCheckingAuth,
  onSignInWithGoogle,
}: {
  isCheckingAuth: boolean;
  onSignInWithGoogle: () => Promise<void>;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClick = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as {code?: unknown}).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(null);
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage('Sign-in popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to sign in with Google. Please try again.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-center overflow-y-auto bg-gradient-to-b from-[#FFE5CC]/55 via-[var(--bg-cream)] to-[var(--bg-cream)] px-4 py-6 sm:px-8 sm:py-10 lg:px-12">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-10">
        {/* Left Visual Story Panel */}
        <div className="flex flex-col items-center lg:col-span-6 lg:items-stretch">
          <div className="relative h-[190px] w-full overflow-hidden rounded-[28px] border border-[var(--bg-border)] shadow-sm sm:h-[260px] lg:h-full lg:min-h-[460px]">
            <img
              src={storyBannerImg}
              alt="Village classroom learning under a banyan tree"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="hidden lg:flex absolute inset-x-0 bottom-0 flex-col justify-end bg-gradient-to-t from-black/75 via-black/35 to-transparent p-7 text-white">
              <div className="flex items-center gap-3.5">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-[3px] border-white bg-[#FFE5CC] shadow-md">
                  <img
                    src={teacherAvatarImg}
                    alt="Boli-Guru Teacher"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <p className="font-display text-2xl font-bold leading-tight">
                    Speak, Listen &amp; Learn
                  </p>
                  <p className="mt-0.5 text-sm text-white/90">
                    Friendly primary-school tutor for Classes 1–5 across India
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="-mt-11 h-[96px] w-[96px] overflow-hidden rounded-full border-4 border-[var(--bg-surface)] bg-[#FFE5CC] shadow-md lg:hidden">
            <img
              src={teacherAvatarImg}
              alt="Boli-Guru Teacher"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Right Sign-In & Highlights Column */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#E65100] sm:text-5xl">
              Boli-Guru
            </h1>
            <p className="mt-1.5 text-sm font-semibold text-[var(--bg-muted)] sm:text-base">
              Your Personal Teacher. Just Speak and Learn.
            </p>
          </div>

          {/* Feature Highlights Grid */}
          <div className="mt-5 grid w-full grid-cols-1 gap-3 rounded-[24px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 shadow-xs sm:grid-cols-2 sm:gap-4 sm:p-5">
            {[
              {
                title: '22 Indian Languages + English',
                desc: 'Speak in Marathi, Hindi, Tamil, Bengali & more',
              },
              {
                title: 'Voice-First Daily Revision',
                desc: 'Talk naturally with your friendly AI teacher',
              },
              {
                title: 'Textbook Photo & Homework Help',
                desc: 'Snap a page for stories, steps & quizzes',
              },
              {
                title: 'Private & Parent Protected',
                desc: 'Safe for Classes 1–5 with parent audio reports',
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#2E7D32]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--bg-ink)] sm:text-[13px]">
                    {item.title}
                  </div>
                  <div className="text-[11.5px] leading-snug text-[var(--bg-muted)] sm:text-xs">
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {errorMessage && (
            <div className="mt-4 flex w-full items-start gap-2 rounded-2xl border border-[#C62828]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs font-bold text-[#8C1D18]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isLoading || isCheckingAuth}
            onClick={() => void handleClick()}
            className="mt-5 inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[20px] bg-[#E65100] px-6 font-display text-base font-bold text-white shadow-md transition-transform hover:bg-[#d84800] active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {isLoading || isCheckingAuth ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>{isCheckingAuth ? 'Checking account...' : 'Signing in...'}</span>
              </>
            ) : (
              <>
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.71 4.31-5.27 4.31-3.17 0-5.76-2.63-5.76-5.89s2.59-5.89 5.76-5.89c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.09 14.69 3.2 12.17 3.2 7.12 3.2 3.04 7.28 3.04 12.5s4.08 9.3 9.13 9.3c5.27 0 8.76-3.7 8.76-8.92 0-.6-.06-1.06-.15-1.78z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <p className="mt-3 text-center text-[11.5px] leading-relaxed text-[var(--bg-muted)] lg:text-left">
            A parent or guardian should sign in to keep your child&apos;s profile and progress private and synced.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. GUARDIAN PROFILE SETUP SCREEN (Exact GuardianSetupScreen.kt) ==================== */
export function GuardianSetupScreen({
  userEmail,
  onSaveProfile,
  onSignOut,
}: {
  userEmail: string;
  onSaveProfile: (input: {
    childName: string;
    classLevel: number;
    boardCode: string;
    languageCode: string;
    parentLanguageCode: string;
    parentPin: string;
    guardianConsent: boolean;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [childName, setChildName] = useState('');
  const [classLevel, setClassLevel] = useState(3);
  const [languageCode, setLanguageCode] = useState('mr');
  const [boardCode, setBoardCode] = useState('MSBSHSE');
  const [hasManuallySelectedBoard, setHasManuallySelectedBoard] = useState(false);
  const [parentPin, setParentPin] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const [langSheetOpen, setLangSheetOpen] = useState(false);
  const [boardSheetOpen, setBoardSheetOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedLanguage: BoliLanguage = useMemo(
    () => findLanguageByCode(languageCode),
    [languageCode],
  );

  const selectedBoard: EducationBoard = useMemo(
    () => ALL_INDIAN_BOARDS.find((b) => b.code === boardCode) || ALL_INDIAN_BOARDS[0],
    [boardCode],
  );

  const quickBoards = useMemo(() => {
    const suggested = defaultBoardCodeForLanguage(languageCode);
    const codes = Array.from(
      new Set(['CBSE', 'CISCE', 'MSBSHSE', suggested, 'UPMSP', 'GSEB', 'TNSCERT', 'KSEAB']),
    );
    return codes
      .map((c) => ALL_INDIAN_BOARDS.find((b) => b.code === c))
      .filter((b): b is EducationBoard => Boolean(b))
      .slice(0, 6);
  }, [languageCode]);

  const handleSelectLanguage = (code: string) => {
    setLanguageCode(code);
    if (!hasManuallySelectedBoard) {
      setBoardCode(defaultBoardCodeForLanguage(code));
    }
    setLangSheetOpen(false);
  };

  const handleSubmit = async () => {
    const cleanName = childName.trim();
    if (cleanName.length < 1 || cleanName.length > 60) {
      setErrorMessage("Please enter your child's name (1 to 60 characters).");
      return;
    }
    if (!/^\d{4}$/.test(parentPin)) {
      setErrorMessage('Please create a 4-digit numeric Parent Mode PIN.');
      return;
    }
    if (!consentChecked) {
      setErrorMessage('Please check Guardian Child-Privacy Consent to continue.');
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await onSaveProfile({
        childName: cleanName,
        classLevel,
        boardCode: selectedBoard.code,
        languageCode: selectedLanguage.code,
        parentLanguageCode: selectedLanguage.code,
        parentPin,
        guardianConsent: true,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save student profile. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-[var(--bg-cream)] px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto w-full max-w-4xl">
        {/* Top Row with signed-in email + Sign Out */}
        <div className="flex items-center justify-between gap-3 pb-4 sm:pb-6">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-[#E65100] sm:text-3xl">
              Create Student Profile
            </h1>
            {userEmail && (
              <div className="truncate text-xs font-semibold text-[var(--bg-muted)]">
                Signed in as {userEmail}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-bold text-[var(--bg-ink)] hover:bg-black/5 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          {/* Student Name */}
          <div className="flex flex-col gap-1.5 rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <label
            htmlFor="setup-child-name"
            className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--bg-ink)]"
          >
            <User className="h-4 w-4 text-[#E65100]" aria-hidden="true" />
            <span>Student&apos;s Name</span>
          </label>
          <input
            id="setup-child-name"
            type="text"
            maxLength={60}
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            placeholder="e.g., Ananya or Rohan"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-3.5 py-3 text-sm font-semibold text-[var(--bg-ink)] placeholder:text-[var(--bg-muted)]"
          />
        </div>

        {/* Class 1–5 Selector */}
        <div className="flex flex-col gap-2 rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--bg-ink)]">
            <GraduationCap className="h-4 w-4 text-[#E65100]" aria-hidden="true" />
            <span>Select School Class (1–5)</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((cls) => {
              const selected = cls === classLevel;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassLevel(cls)}
                  className={`min-h-[48px] rounded-2xl border text-xs font-extrabold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#E65100] bg-[#E65100] text-white'
                      : 'border-[var(--bg-border)] bg-[var(--bg-cream)] text-[var(--bg-ink)]'
                  }`}
                >
                  Class {cls}
                </button>
              );
            })}
          </div>
        </div>

        {/* Learning Language Selector */}
        <div className="flex items-center justify-between gap-2 rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--bg-ink)]">Learning Language</div>
            <div className="truncate text-xs text-[var(--bg-muted)]">
              {selectedLanguage.nativeName} ({selectedLanguage.englishName})
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLangSheetOpen(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#E65100]/35 bg-[var(--bg-cream)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
          >
            <Languages className="h-4 w-4 text-[#E65100]" aria-hidden="true" />
            <span>{selectedLanguage.nativeName}</span>
          </button>
        </div>

        {/* Education Board Selector */}
        <div className="flex flex-col gap-2.5 rounded-[20px] border border-[#00796B]/40 bg-[var(--bg-surface)] p-4">
          <div className="flex items-start gap-2">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[#00796B]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[var(--bg-ink)]">
                Select School Education Board
              </div>
              <div className="text-[11px] text-[var(--bg-muted)]">
                Boli-Guru silently syncs lessons to Class {classLevel} • {selectedBoard.shortName}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--bg-peacock-container)]/75 px-3 py-2">
            <div className="text-xs font-extrabold text-[#00796B]">{selectedBoard.shortName}</div>
            <div className="text-[11px] text-[var(--bg-on-peacock-container)]">
              {selectedBoard.state} • {selectedBoard.authority}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickBoards.map((board) => {
              const selected = board.code === selectedBoard.code;
              return (
                <button
                  key={board.code}
                  type="button"
                  onClick={() => {
                    setBoardCode(board.code);
                    setHasManuallySelectedBoard(true);
                  }}
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#00796B] bg-[#00796B] text-white'
                      : 'border-[var(--bg-border)] bg-[var(--bg-cream)] text-[var(--bg-ink)]'
                  }`}
                >
                  {board.shortName}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setBoardSheetOpen(true)}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-2xl border border-[#00796B]/45 bg-[var(--bg-cream)] px-3 text-xs font-extrabold text-[#00796B] cursor-pointer"
          >
            <Landmark className="h-4 w-4" aria-hidden="true" />
            <span>View All {ALL_INDIAN_BOARDS.length} Indian National &amp; State Boards</span>
          </button>
        </div>

        {/* 4-Digit Parent Mode PIN */}
        <div className="flex flex-col gap-1.5 rounded-[20px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
          <label
            htmlFor="setup-parent-pin"
            className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--bg-ink)]"
          >
            <Lock className="h-4 w-4 text-[#00796B]" aria-hidden="true" />
            <span>Create 4-Digit Parent Mode PIN</span>
          </label>
          <input
            id="setup-parent-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={parentPin}
            onChange={(e) => setParentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="e.g., 1234"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-cream)] px-4 py-3 text-center font-mono text-base font-bold tracking-[0.3em] text-[var(--bg-ink)]"
          />
        </div>

        {/* Guardian Child-Privacy Consent */}
        <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-[#2E7D32]/35 bg-[var(--bg-banyan-container)]/60 p-4 md:col-span-2">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#2E7D32]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-xs font-extrabold text-[#2E7D32]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guardian Child-Privacy Consent</span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--bg-on-banyan-container)]">
              I am a parent/guardian and consent to storing only minimal learning progress privately for my child. No raw child audio is permanently stored, no profiles are public, and I can delete all data anytime in Parent Mode.
            </p>
          </div>
        </label>

        {errorMessage && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#C62828]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs font-bold text-[#8C1D18] md:col-span-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="md:col-span-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSubmit()}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[20px] bg-gradient-to-r from-[#E65100] to-[#FF6F00] px-6 font-display text-base font-bold text-white shadow-md transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Creating Student Profile...</span>
              </>
            ) : (
              <span>Save Profile &amp; Start Learning</span>
            )}
          </button>
        </div>
        </div>
      </div>

      <LanguagePickerSheet
        open={langSheetOpen}
        title="Select Learning Language"
        selectedCode={selectedLanguage.code}
        onSelect={(l) => handleSelectLanguage(l.code)}
        onClose={() => setLangSheetOpen(false)}
      />

      <BoardPickerSheet
        open={boardSheetOpen}
        selectedCode={selectedBoard.code}
        onSelect={(b) => {
          setBoardCode(b.code);
          setHasManuallySelectedBoard(true);
          setBoardSheetOpen(false);
        }}
        onClose={() => setBoardSheetOpen(false)}
      />
    </div>
  );
}
