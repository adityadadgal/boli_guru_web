/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {onAuthStateChanged, type User} from 'firebase/auth';
import {Filter, GraduationCap, Landmark, Loader2} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import teacherAvatarImg from './assets/images/teacher_avatar.jpg';
import {AuthScreen, GuardianSetupScreen} from './components/BoliAuthAndSetup';
import {BoliHomeScreen, BoliScreen} from './components/BoliHomeScreen';
import {
  BoardPickerSheet,
  EditStudentDialog,
  LanguagePickerSheet,
} from './components/BoliSheets';
import {
  LearningProgressView,
  LiveVoiceView,
  MyTextbooksView,
  ParentModeView,
  TextbookPhotoView,
  VoiceQuizView,
} from './components/BoliSubScreens';
import {ErrorBoundary} from './components/ErrorBoundary';
import {
  ALL_INDIAN_BOARDS,
  buildCurriculumFilterKey,
  clearOfflineBookPacks,
  findLanguageByCode,
  getStarterChaptersForFilter,
  loadOfflineBookPacks,
  type OfflineBookPack,
  OfflineLessonRecord,
  QuizAttemptRecord,
  saveOfflineBookPacks,
  type StudySourceLink,
  TextbookChapter,
} from './data/boliGuruData';
import {
  auth,
  createStudentProfile,
  deleteAllUserData,
  fetchStudentProfile,
  incrementStudentProgress,
  loadQuizAttempts,
  loadSavedLessons,
  type PersistedStudentProfile,
  saveLessonToFirestore,
  saveQuizAttemptToFirestore,
  signInWithGoogle,
  signOutUser,
  updateStudentProfileSettings,
} from './firebase';
import {useSpeechEngine} from './hooks/useSpeechEngine';
import {
  FRIENDLY_ERRORS,
  installGlobalErrorHandlers,
  reportClientError,
  setErrorReporterContext,
} from './utils/errorReporter';

function BoliGuruShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  const [screen, setScreen] = useState<BoliScreen>('home');
  const [profile, setProfile] = useState<PersistedStudentProfile | null>(null);
  // Offline book packs keyed strictly by "boardCode::classLevel::languageCode" and persisted to localStorage
  const [bookPacksByFilter, setBookPacksByFilter] = useState<Record<string, OfflineBookPack>>({});
  const [isSyncingBooks, setIsSyncingBooks] = useState(false);
  const [bookSyncError, setBookSyncError] = useState<string | null>(null);
  const syncingKeysRef = useRef<Set<string>>(new Set());
  const [offlineLessons, setOfflineLessons] = useState<OfflineLessonRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([]);

  const [lastSpokenText, setLastSpokenText] = useState('');
  const [quizTopic, setQuizTopic] = useState('Plants & Nature');
  const [liveTopicHint, setLiveTopicHint] = useState<string>('');
  const [parentToast, setParentToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const lastAutoWelcomedKeyRef = useRef<string>('');

  // Bottom sheets & dialogs
  const [boardSheetOpen, setBoardSheetOpen] = useState(false);
  const [langSheetOpen, setLangSheetOpen] = useState(false);
  const [parentLangSheetOpen, setParentLangSheetOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const activeLanguage = useMemo(
    () => findLanguageByCode(profile?.languageCode || 'mr'),
    [profile?.languageCode],
  );

  const parentLanguage = useMemo(
    () => findLanguageByCode(profile?.parentLanguageCode || profile?.languageCode || 'mr'),
    [profile?.languageCode, profile?.parentLanguageCode],
  );

  const activeBoard = useMemo(
    () =>
      ALL_INDIAN_BOARDS.find((b) => b.code === (profile?.boardCode || 'MSBSHSE')) ||
      ALL_INDIAN_BOARDS[0],
    [profile?.boardCode],
  );

  const activeClassLevel = profile?.classLevel || 3;
  const activeFilterKey = buildCurriculumFilterKey(
    activeBoard.code,
    activeClassLevel,
    activeLanguage.code,
  );

  const activeBookPack = bookPacksByFilter[activeFilterKey];

  // Chapters strictly scoped to the active Board + Class + Language filter
  const activeChapters = useMemo(() => {
    const saved = activeBookPack?.chapters;
    if (saved && saved.length > 0) {
      return saved.filter(
        (ch) =>
          ch.classLevel === activeClassLevel &&
          ch.boardCode === activeBoard.code &&
          ch.languageCode === activeLanguage.code,
      );
    }
    return getStarterChaptersForFilter(activeClassLevel, activeBoard, activeLanguage);
  }, [activeBoard, activeBookPack?.chapters, activeClassLevel, activeLanguage]);

  const activeBookSources: StudySourceLink[] = useMemo(
    () => activeBookPack?.sources || [],
    [activeBookPack?.sources],
  );
  const isActivePackSyncedFromGoogle = Boolean(activeBookPack?.syncedFromGoogle);

  const speechSettings = useMemo(
    () => ({
      languageCode: activeLanguage.bcp47,
      voiceURI: '',
      rate: 0.94,
      pitch: 1.0,
      volume: 1.0,
    }),
    [activeLanguage.bcp47],
  );

  const engine = useSpeechEngine(speechSettings);

  // Install global unhandled error listeners once
  useEffect(() => {
    installGlobalErrorHandlers();
  }, []);

  // Keep error reporter context synced with active username, email, class, board, language, and screen
  useEffect(() => {
    setErrorReporterContext({
      username: profile?.childName || user?.displayName || 'Guest / Not Signed In',
      userEmail: user?.email || '',
      userId: user?.uid || '',
      classLevel: activeClassLevel,
      boardCode: activeBoard.code,
      boardName: activeBoard.fullName,
      languageName: activeLanguage.englishName,
      languageCode: activeLanguage.code,
      screen,
    });
  }, [
    activeBoard.code,
    activeBoard.fullName,
    activeClassLevel,
    activeLanguage.code,
    activeLanguage.englishName,
    profile?.childName,
    screen,
    user?.displayName,
    user?.email,
    user?.uid,
  ]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setOfflineLessons([]);
        setQuizAttempts([]);
        setBookPacksByFilter({});
        setBookSyncError(null);
        setScreen('home');
        setProfileLoadError(null);
        lastAutoWelcomedKeyRef.current = '';
      }
    });
    return unsubscribe;
  }, []);

  // Load authenticated user's profile, saved lessons, and quiz attempts from Firestore
  const loadAccountData = useCallback(async (uid: string) => {
    setIsLoadingProfile(true);
    setProfileLoadError(null);
    try {
      const loadedProfile = await fetchStudentProfile(uid);
      setProfile(loadedProfile);
      if (loadedProfile) {
        const board =
          ALL_INDIAN_BOARDS.find((b) => b.code === loadedProfile.boardCode) ||
          ALL_INDIAN_BOARDS[0];
        // Hydrate permanently saved offline textbook packs for this student
        setBookPacksByFilter(loadOfflineBookPacks(uid));
        const [lessons, quizzes] = await Promise.all([
          loadSavedLessons(uid, board.shortName, loadedProfile.classLevel),
          loadQuizAttempts(uid),
        ]);
        setOfflineLessons(lessons);
        setQuizAttempts(quizzes);
      } else {
        setBookPacksByFilter({});
        setOfflineLessons([]);
        setQuizAttempts([]);
      }
    } catch (err) {
      reportClientError({
        source: 'App.loadAccountData',
        error: err,
        extra: {uid},
      });
      setProfileLoadError(FRIENDLY_ERRORS.profileLoad);
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid) return;
    void loadAccountData(user.uid);
  }, [authReady, user?.uid, loadAccountData]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showParentToast = useCallback((msg: string) => {
    setParentToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setParentToast('');
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const engineSpeak = engine.speak;
  const speakBoliGuru = useCallback(
    (
      text: string,
      bcp47?: string,
      languageName?: string,
      onEnd?: () => void,
      opts?: {autoStart?: boolean},
    ) => {
      const clean = text.trim();
      if (!clean) return;
      setLastSpokenText(clean);
      engineSpeak(clean, {
        languageCode: bcp47 || activeLanguage.bcp47,
        languageName: languageName || activeLanguage.englishName,
        rate: 0.94,
        pitch: 1.0,
        volume: 1.0,
        autoStart: opts?.autoStart,
        onEnd,
      });
    },
    [activeLanguage.bcp47, activeLanguage.englishName, engineSpeak],
  );

  // Automatically speak the welcome message as soon as the Home screen loads (or language changes on Home)
  const isSignedInWithProfile = authReady && Boolean(user) && !isLoadingProfile && Boolean(profile);
  useEffect(() => {
    if (!isSignedInWithProfile || !user?.uid || !profile || screen !== 'home') return;
    const welcomeKey = `${user.uid}::${activeLanguage.code}`;
    if (lastAutoWelcomedKeyRef.current === welcomeKey) return;

    const timer = window.setTimeout(() => {
      lastAutoWelcomedKeyRef.current = welcomeKey;
      speakBoliGuru(
        `${activeLanguage.greeting} ${activeLanguage.whatLearnedPrompt}`,
        activeLanguage.bcp47,
        activeLanguage.englishName,
        undefined,
        {autoStart: true},
      );
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    activeLanguage.bcp47,
    activeLanguage.code,
    activeLanguage.englishName,
    activeLanguage.greeting,
    activeLanguage.whatLearnedPrompt,
    isSignedInWithProfile,
    profile,
    screen,
    speakBoliGuru,
    user?.uid,
  ]);

  const navigate = useCallback(
    (next: BoliScreen) => {
      engine.stopSpeaking();
      engine.stopListening();
      engine.clearRecognitionError();
      if (next !== 'live') {
        setLiveTopicHint('');
      }
      setScreen(next);
    },
    [engine],
  );

  const handleSignOut = useCallback(async () => {
    engine.stopSpeaking();
    engine.stopListening();
    engine.clearRecognitionError();
    await signOutUser();
    setProfile(null);
    setOfflineLessons([]);
    setQuizAttempts([]);
    setBookPacksByFilter({});
    setBookSyncError(null);
    setScreen('home');
  }, [engine]);

  const handleCreateProfile = useCallback(
    async (input: {
      childName: string;
      classLevel: number;
      boardCode: string;
      languageCode: string;
      parentLanguageCode: string;
      parentPin: string;
      guardianConsent: boolean;
    }) => {
      if (!user?.uid) throw new Error('Please sign in again to create your student profile.');
      const created = await createStudentProfile(user.uid, input);
      setProfile(created);
      setOfflineLessons([]);
      setQuizAttempts([]);
      setBookPacksByFilter(loadOfflineBookPacks(user.uid));
      setScreen('home');
    },
    [user?.uid],
  );

  const handleUpdateSettings = useCallback(
    async (
      patch: Partial<{
        childName: string;
        classLevel: number;
        boardCode: string;
        languageCode: string;
        parentLanguageCode: string;
      }>,
    ) => {
      if (!user?.uid || !profile) return;
      setProfile((prev) => (prev ? {...prev, ...patch} : prev));
      try {
        await updateStudentProfileSettings(user.uid, patch);
      } catch (err) {
        reportClientError({source: 'Firestore.updateStudentProfileSettings', error: err, extra: {patch}});
      }
    },
    [profile, user?.uid],
  );

  const handleSaveOfflineLesson = useCallback(
    (title: string, spokenText: string, storyText?: string) => {
      if (!user?.uid || !profile) return;
      const newLesson: OfflineLessonRecord = {
        id: `lesson_${Date.now()}`,
        title,
        languageCode: activeLanguage.code,
        boardShort: activeBoard.shortName,
        classLevel: profile.classLevel,
        spokenText,
        storyText,
        savedAt: Date.now(),
      };
      setOfflineLessons((prev) => [newLesson, ...prev.slice(0, 29)]);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              sessionsCompleted: prev.sessionsCompleted + 1,
              stars: prev.stars + 1,
            }
          : prev,
      );
      void saveLessonToFirestore(user.uid, newLesson).catch((err) =>
        reportClientError({source: 'Firestore.saveLessonToFirestore', error: err}),
      );
      void incrementStudentProgress(user.uid, 1, 1).catch((err) =>
        reportClientError({source: 'Firestore.incrementStudentProgress', error: err}),
      );
    },
    [activeBoard.shortName, activeLanguage.code, profile, user?.uid],
  );

  const handleAwardStars = useCallback(
    (delta: number) => {
      if (!user?.uid || delta <= 0) return;
      setProfile((prev) => (prev ? {...prev, stars: prev.stars + delta} : prev));
      void incrementStudentProgress(user.uid, delta, 0).catch((err) =>
        reportClientError({source: 'Firestore.incrementStars', error: err, extra: {delta}}),
      );
    },
    [user?.uid],
  );

  const handleSaveQuizAttempt = useCallback(
    (attempt: Omit<QuizAttemptRecord, 'id' | 'completedAt'>) => {
      if (!user?.uid) return;
      const record: QuizAttemptRecord = {
        ...attempt,
        id: `quiz_${Date.now()}`,
        completedAt: Date.now(),
      };
      setQuizAttempts((prev) => [record, ...prev.slice(0, 29)]);
      void saveQuizAttemptToFirestore(user.uid, record, activeLanguage.code).catch((err) =>
        reportClientError({source: 'Firestore.saveQuizAttemptToFirestore', error: err}),
      );
    },
    [activeLanguage.code, user?.uid],
  );

  const handleDeleteAllData = useCallback(async () => {
    if (!user?.uid) return;
    engine.stopSpeaking();
    engine.stopListening();
    await deleteAllUserData(user.uid);
    clearOfflineBookPacks(user.uid);
    setProfile(null);
    setOfflineLessons([]);
    setQuizAttempts([]);
    setBookPacksByFilter({});
    setScreen('home');
  }, [engine, user?.uid]);

  const persistBookPacks = useCallback(
    (updater: (prev: Record<string, OfflineBookPack>) => Record<string, OfflineBookPack>) => {
      setBookPacksByFilter((prev) => {
        const next = updater(prev);
        if (user?.uid) {
          saveOfflineBookPacks(user.uid, next);
        }
        return next;
      });
    },
    [user?.uid],
  );

  // Discover real textbooks/chapters from Google for the exact active Board + Class + Language
  // and automatically download & save ALL of them to offline storage in My Textbooks.
  const handleDiscoverChapters = useCallback(
    async (options?: {silent?: boolean}) => {
      if (!profile || !user?.uid) return;
      const filterKey = buildCurriculumFilterKey(
        activeBoard.code,
        profile.classLevel,
        activeLanguage.code,
      );
      if (syncingKeysRef.current.has(filterKey)) return;

      syncingKeysRef.current.add(filterKey);
      setIsSyncingBooks(true);
      setBookSyncError(null);

      try {
        const resp = await fetch('/api/textbook/discover', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            classLevel: profile.classLevel,
            boardCode: activeBoard.code,
            boardShort: activeBoard.shortName,
            boardName: activeBoard.fullName,
            boardAuthority: activeBoard.authority,
            boardState: activeBoard.state,
            languageCode: activeLanguage.code,
            languageName: activeLanguage.englishName,
            languageNative: activeLanguage.nativeName,
          }),
        });
        const data = (await resp.json()) as {
          chapters?: TextbookChapter[];
          sources?: StudySourceLink[];
          syncedFromGoogle?: boolean;
          error?: string;
        };
        if (!resp.ok || !Array.isArray(data.chapters) || data.chapters.length === 0) {
          throw new Error(data.error || 'Could not download board textbooks from Google.');
        }

        const now = Date.now();
        const freshGoogleChapters: TextbookChapter[] = data.chapters.map((c, idx) => ({
          ...c,
          id: c.id || `google-${activeBoard.code}-${profile.classLevel}-${activeLanguage.code}-${idx + 1}`,
          classLevel: profile.classLevel,
          boardCode: activeBoard.code,
          boardShort: activeBoard.shortName,
          languageCode: activeLanguage.code,
          downloaded: true, // Automatically saved to My Textbooks offline pack
          syncedFromGoogle: data.syncedFromGoogle !== false,
          savedAt: c.savedAt || now,
        }));

        persistBookPacks((prev) => {
          const existing = prev[filterKey]?.chapters || [];
          const freshTitles = new Set(freshGoogleChapters.map((c) => c.title.toLowerCase()));
          const preservedOffline = existing.filter(
            (c) =>
              c.downloaded &&
              c.syncedFromGoogle &&
              c.classLevel === profile.classLevel &&
              c.boardCode === activeBoard.code &&
              c.languageCode === activeLanguage.code &&
              !freshTitles.has(c.title.toLowerCase()),
          );
          return {
            ...prev,
            [filterKey]: {
              chapters: [...freshGoogleChapters, ...preservedOffline],
              sources: Array.isArray(data.sources) ? data.sources : prev[filterKey]?.sources || [],
              syncedFromGoogle: true,
              lastSyncedAt: now,
            },
          };
        });
      } catch (err) {
        reportClientError({
          source: 'MyTextbooks.discover',
          error: err,
          extra: {filterKey},
        });
        if (!options?.silent) {
          setBookSyncError(FRIENDLY_ERRORS.bookSync);
        }
      } finally {
        syncingKeysRef.current.delete(filterKey);
        if (syncingKeysRef.current.size === 0) {
          setIsSyncingBooks(false);
        }
      }
    },
    [activeBoard, activeLanguage, persistBookPacks, profile, user?.uid],
  );

  // Automatic background check: whenever student clicks My Textbooks or Take a Textbook Photo
  // (or changes Class / Board / Language while inside them), automatically verify & download
  // required Google textbooks for that exact Board + Language + Class into My Textbooks Offline.
  useEffect(() => {
    if (!isSignedInWithProfile || !profile || !user?.uid) return;
    if (screen !== 'textbooks' && screen !== 'textbook') return;
    const existingPack = bookPacksByFilter[activeFilterKey];
    if (existingPack?.syncedFromGoogle && existingPack.chapters.length > 0) return;
    if (syncingKeysRef.current.has(activeFilterKey)) return;

    const timer = window.setTimeout(() => {
      void handleDiscoverChapters({silent: true});
    }, 180);
    return () => {
      window.clearTimeout(timer);
    };
  }, [
    activeFilterKey,
    bookPacksByFilter,
    handleDiscoverChapters,
    isSignedInWithProfile,
    profile,
    screen,
    user?.uid,
  ]);

  const handleToggleChapterDownload = useCallback(
    (id: string) => {
      persistBookPacks((prev) => {
        const existingPack = prev[activeFilterKey];
        const list =
          existingPack?.chapters && existingPack.chapters.length > 0
            ? existingPack.chapters
            : getStarterChaptersForFilter(activeClassLevel, activeBoard, activeLanguage);
        return {
          ...prev,
          [activeFilterKey]: {
            chapters: list.map((c) => (c.id === id ? {...c, downloaded: !c.downloaded} : c)),
            sources: existingPack?.sources || [],
            syncedFromGoogle: Boolean(existingPack?.syncedFromGoogle),
            lastSyncedAt: existingPack?.lastSyncedAt || Date.now(),
          },
        };
      });
    },
    [activeBoard, activeClassLevel, activeFilterKey, activeLanguage, persistBookPacks],
  );

  const handleDownloadAllChapters = useCallback(() => {
    persistBookPacks((prev) => {
      const existingPack = prev[activeFilterKey];
      const list =
        existingPack?.chapters && existingPack.chapters.length > 0
          ? existingPack.chapters
          : getStarterChaptersForFilter(activeClassLevel, activeBoard, activeLanguage);
      return {
        ...prev,
        [activeFilterKey]: {
          chapters: list.map((c) => ({...c, downloaded: true, savedAt: c.savedAt || Date.now()})),
          sources: existingPack?.sources || [],
          syncedFromGoogle: Boolean(existingPack?.syncedFromGoogle),
          lastSyncedAt: existingPack?.lastSyncedAt || Date.now(),
        },
      };
    });
  }, [activeBoard, activeClassLevel, activeFilterKey, activeLanguage, persistBookPacks]);

  const downloadedCount = useMemo(
    () => activeChapters.filter((c) => c.downloaded).length,
    [activeChapters],
  );

  const recentTopics = useMemo(
    () => [
      ...offlineLessons.slice(0, 4).map((l) => l.title),
      ...quizAttempts.slice(0, 3).map((q) => q.topic),
    ],
    [offlineLessons, quizAttempts],
  );

  const navItems: Array<{id: BoliScreen; label: string}> = [
    {id: 'home', label: 'Home'},
    {id: 'live', label: 'Talk Live'},
    {id: 'textbook', label: 'Textbook Photo'},
    {id: 'textbooks', label: 'My Textbooks'},
    {id: 'quiz', label: 'Quiz'},
    {id: 'progress', label: 'Progress'},
  ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-cream)] text-[var(--bg-ink)]">
      {/* Responsive Top Website Navigation Bar (visible on tablet/desktop once signed in with profile) */}
      {isSignedInWithProfile && profile && (
        <header className="sticky top-0 z-30 border-b border-[var(--bg-border)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          {/* Desktop / Tablet Primary Nav Row */}
          <div className="mx-auto hidden h-16 w-full max-w-6xl items-center justify-between gap-6 px-6 md:flex lg:px-8">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex shrink-0 items-center gap-2.5 text-left cursor-pointer"
            >
              <img
                src={teacherAvatarImg}
                alt="Boli-Guru"
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full border-2 border-[#FFE5CC] object-cover"
              />
              <span className="font-display text-xl font-extrabold tracking-tight text-[#E65100] whitespace-nowrap">
                Boli-Guru
              </span>
            </button>

            <nav aria-label="Primary navigation" className="flex items-center gap-1 lg:gap-2">
              {navItems.map((item) => {
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`rounded-xl px-3 py-2 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-marigold-container)] text-[#E65100]'
                        : 'text-[var(--bg-muted)] hover:bg-[var(--bg-surface-variant)] hover:text-[var(--bg-ink)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setLangSheetOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E65100]/30 bg-[var(--bg-cream)] px-3 py-1.5 text-xs font-extrabold text-[var(--bg-ink)] whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--bg-marigold-container)]/60 cursor-pointer"
              >
                <span>{activeLanguage.nativeName}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('parent')}
                className={`inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  screen === 'parent'
                    ? 'bg-[#00796B] text-white'
                    : 'border border-[#00796B]/35 bg-[var(--bg-peacock-container)]/65 text-[#00796B] hover:bg-[var(--bg-peacock-container)]'
                }`}
              >
                Parent Mode
              </button>
            </div>
          </div>

          {/* Persistent Always-On Class & Board Curriculum Filter Bar (Desktop, Tablet & Phone) */}
          <div className="border-t border-[var(--bg-border)]/70 bg-[var(--bg-cream)]/95">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#00796B] sm:text-xs">
                <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Active Curriculum Filter</span>
              </div>

              <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                {/* Always-On Class Filter (Class 1–5) */}
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E65100]/35 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--bg-ink)]">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#E65100]" aria-hidden="true" />
                  <span className="sr-only">Filter by Class</span>
                  <select
                    aria-label="Active Class Filter"
                    value={profile.classLevel}
                    onChange={(e) =>
                      void handleUpdateSettings({classLevel: Number(e.target.value)})
                    }
                    className="bg-transparent pr-1 font-extrabold text-[var(--bg-ink)] outline-none cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5].map((cls) => (
                      <option key={cls} value={cls}>
                        Class {cls}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Always-On Education Board Filter (All 36 Boards) */}
                <button
                  type="button"
                  onClick={() => setBoardSheetOpen(true)}
                  title={`Active Board Filter: ${activeBoard.fullName} (${activeBoard.authority})`}
                  className="inline-flex max-w-[240px] items-center gap-1.5 rounded-xl border border-[#00796B]/35 bg-[var(--bg-peacock-container)]/70 px-3 py-1.5 text-xs font-extrabold text-[#00796B] transition-colors hover:bg-[var(--bg-peacock-container)] sm:max-w-[340px] cursor-pointer"
                >
                  <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{activeBoard.shortName}</span>
                </button>
              </div>
            </div>
          </div>
        </header>
      )}

      <main className="relative flex flex-1 w-full flex-col">
        {/* Step 1: Unauthenticated -> Sign in with Google */}
        {(!authReady || !user) && (
          <AuthScreen
            isCheckingAuth={!authReady}
            onSignInWithGoogle={async () => {
              await signInWithGoogle();
            }}
          />
        )}

        {/* Step 2: Authenticated & checking Firestore profile */}
        {authReady && user && isLoadingProfile && (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
            <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-[#FFE5CC] bg-[#FFE5CC] shadow-sm">
              <img
                src={teacherAvatarImg}
                alt="Boli-Guru Teacher"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#E65100]">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Loading your Boli-Guru profile...</span>
            </div>
          </div>
        )}

        {/* Step 2b: Profile load error recovery */}
        {authReady && user && !isLoadingProfile && profileLoadError && !profile && (
          <div className="mx-auto flex flex-1 max-w-md flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <h2 className="font-display text-lg font-bold text-[#8C1D18]">
              Could not load student profile
            </h2>
            <p className="text-xs text-[var(--bg-muted)]">
              Please check your connection and try again, or sign in with another account.
            </p>
            <div className="mt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => void loadAccountData(user.uid)}
                className="min-h-[44px] rounded-2xl bg-[#E65100] px-5 text-xs font-extrabold text-white cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[44px] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-5 text-xs font-extrabold text-[var(--bg-ink)] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Authenticated but no student profile yet -> Guardian Profile Setup */}
        {authReady && user && !isLoadingProfile && !profileLoadError && !profile && (
          <GuardianSetupScreen
            userEmail={user.email || ''}
            onSaveProfile={handleCreateProfile}
            onSignOut={handleSignOut}
          />
        )}

        {/* Step 4: Authenticated with real student profile -> Boli-Guru Home & Screens */}
        {isSignedInWithProfile && profile && (
          <>
            {screen === 'home' && (
              <BoliHomeScreen
                profile={profile}
                language={activeLanguage}
                board={activeBoard}
                downloadedCount={downloadedCount}
                isSpeaking={engine.isSpeaking}
                isLoadingSpeech={engine.isLoadingSpeech}
                lastSpokenText={lastSpokenText}
                onOpenBoardPicker={() => setBoardSheetOpen(true)}
                onOpenLanguagePicker={() => setLangSheetOpen(true)}
                onSpeakGreeting={() =>
                  speakBoliGuru(
                    `${activeLanguage.greeting} ${activeLanguage.whatLearnedPrompt}`,
                    activeLanguage.bcp47,
                    activeLanguage.englishName,
                  )
                }
                onStopSpeaking={engine.stopSpeaking}
                onReplayLastSpoken={() =>
                  speakBoliGuru(lastSpokenText, activeLanguage.bcp47, activeLanguage.englishName)
                }
                onNavigate={navigate}
              />
            )}

            {screen === 'live' && (
              <LiveVoiceView
                profile={profile}
                language={activeLanguage}
                board={activeBoard}
                initialTopicHint={liveTopicHint}
                isSpeaking={engine.isSpeaking}
                isLoadingSpeech={engine.isLoadingSpeech}
                isListening={engine.isListening}
                isTranscribing={engine.isTranscribing}
                sttSupported={engine.sttSupported}
                interimTranscript={engine.interimTranscript}
                recognitionError={engine.recognitionError}
                audioLevels={engine.audioLevels}
                onClearRecognitionError={engine.clearRecognitionError}
                onOpenLanguagePicker={() => setLangSheetOpen(true)}
                onOpenBoardPicker={() => setBoardSheetOpen(true)}
                onChangeClassLevel={(cls) => void handleUpdateSettings({classLevel: cls})}
                onSwitchLanguage={(langCode) => void handleUpdateSettings({languageCode: langCode})}
                onSpeak={speakBoliGuru}
                onStopSpeaking={engine.stopSpeaking}
                onStartListening={(onFinal, opts) =>
                  engine.startListening({
                    languageCode: activeLanguage.bcp47,
                    languageName: activeLanguage.englishName,
                    continuous: false,
                    silentOnNoSpeech: opts?.silentOnNoSpeech,
                    onFinalResult: onFinal,
                  })
                }
                onStopListening={engine.stopListening}
                onCompleteSession={handleSaveOfflineLesson}
                onBack={() => navigate('home')}
              />
            )}

            {screen === 'textbook' && (
              <TextbookPhotoView
                profile={profile}
                language={activeLanguage}
                board={activeBoard}
                syncedChapters={activeChapters}
                isSyncingBooks={isSyncingBooks}
                isLoadingSpeech={engine.isLoadingSpeech}
                isListening={engine.isListening}
                isTranscribing={engine.isTranscribing}
                sttSupported={engine.sttSupported}
                recognitionError={engine.recognitionError}
                onClearRecognitionError={engine.clearRecognitionError}
                onSpeak={speakBoliGuru}
                onStartListening={(onFinal) =>
                  engine.startListening({
                    languageCode: activeLanguage.bcp47,
                    languageName: activeLanguage.englishName,
                    continuous: false,
                    onFinalResult: onFinal,
                  })
                }
                onStopListening={engine.stopListening}
                onSaveLesson={handleSaveOfflineLesson}
                onBack={() => navigate('home')}
              />
            )}

            {screen === 'textbooks' && (
              <MyTextbooksView
                profile={profile}
                language={activeLanguage}
                board={activeBoard}
                chapters={activeChapters}
                googleSources={activeBookSources}
                syncedFromGoogle={isActivePackSyncedFromGoogle}
                isSyncingBooks={isSyncingBooks}
                syncError={bookSyncError}
                onClearSyncError={() => setBookSyncError(null)}
                isListening={engine.isListening}
                isTranscribing={engine.isTranscribing}
                sttSupported={engine.sttSupported}
                recognitionError={engine.recognitionError}
                onClearRecognitionError={engine.clearRecognitionError}
                onToggleDownload={handleToggleChapterDownload}
                onDownloadAll={handleDownloadAllChapters}
                onDiscoverChapters={() => handleDiscoverChapters({silent: false})}
                onSpeakChapter={(ch) => {
                  const langObj = findLanguageByCode(ch.languageCode);
                  speakBoliGuru(ch.recitationText, langObj.bcp47, langObj.englishName);
                }}
                onQuizChapter={(ch) => {
                  setQuizTopic(ch.title);
                  navigate('quiz');
                }}
                onAskLiveTeacherAboutQuery={(q) => {
                  setLiveTopicHint(q);
                  navigate('live');
                }}
                onStartVoiceSearch={(onQuery) =>
                  engine.startListening({
                    languageCode: activeLanguage.bcp47,
                    languageName: activeLanguage.englishName,
                    continuous: false,
                    onFinalResult: onQuery,
                  })
                }
                onStopVoiceSearch={engine.stopListening}
                onBack={() => navigate('home')}
              />
            )}

            {screen === 'quiz' && (
              <VoiceQuizView
                profile={profile}
                language={activeLanguage}
                board={activeBoard}
                initialTopic={quizTopic}
                isSpeaking={engine.isSpeaking}
                isLoadingSpeech={engine.isLoadingSpeech}
                isListening={engine.isListening}
                isTranscribing={engine.isTranscribing}
                sttSupported={engine.sttSupported}
                recognitionError={engine.recognitionError}
                onClearRecognitionError={engine.clearRecognitionError}
                onSpeak={speakBoliGuru}
                onStartListening={(onFinal) =>
                  engine.startListening({
                    languageCode: activeLanguage.bcp47,
                    languageName: activeLanguage.englishName,
                    continuous: false,
                    onFinalResult: onFinal,
                  })
                }
                onStopListening={engine.stopListening}
                onAwardStars={handleAwardStars}
                onSaveQuizAttempt={handleSaveQuizAttempt}
                onBack={() => navigate('home')}
              />
            )}

            {screen === 'progress' && (
              <LearningProgressView
                profile={profile}
                board={activeBoard}
                lessons={offlineLessons}
                quizAttempts={quizAttempts}
                onSpeak={speakBoliGuru}
                onBack={() => navigate('home')}
              />
            )}

            {screen === 'parent' && (
              <ParentModeView
                profile={profile}
                parentPinHash={profile.parentPinHash}
                language={activeLanguage}
                parentLanguage={parentLanguage}
                board={activeBoard}
                recentTopics={recentTopics}
                toastMessage={parentToast}
                isLoadingSpeech={engine.isLoadingSpeech}
                onOpenParentLanguagePicker={() => setParentLangSheetOpen(true)}
                onSpeak={speakBoliGuru}
                onOpenEditDialog={() => setEditDialogOpen(true)}
                onResetAllData={handleDeleteAllData}
                onSignOut={handleSignOut}
                onBack={() => navigate('home')}
              />
            )}
          </>
        )}
      </main>

      {profile && (
        <>
          <BoardPickerSheet
            open={boardSheetOpen}
            selectedCode={profile.boardCode}
            onSelect={(b) => void handleUpdateSettings({boardCode: b.code})}
            onClose={() => setBoardSheetOpen(false)}
          />

          <LanguagePickerSheet
            open={langSheetOpen}
            title="Select Learning Language"
            selectedCode={profile.languageCode}
            onSelect={(l) => void handleUpdateSettings({languageCode: l.code})}
            onClose={() => setLangSheetOpen(false)}
          />

          <LanguagePickerSheet
            open={parentLangSheetOpen}
            title="Select Parent Report Language"
            selectedCode={profile.parentLanguageCode}
            onSelect={(l) => void handleUpdateSettings({parentLanguageCode: l.code})}
            onClose={() => setParentLangSheetOpen(false)}
          />

          <EditStudentDialog
            open={editDialogOpen}
            profile={profile}
            onSave={(patch) => {
              void handleUpdateSettings(patch);
              showParentToast('Student details updated and synced to your account.');
            }}
            onClose={() => setEditDialogOpen(false)}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BoliGuruShell />
    </ErrorBoundary>
  );
}
