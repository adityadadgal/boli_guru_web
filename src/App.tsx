/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {onAuthStateChanged, type User} from 'firebase/auth';
import {Loader2} from 'lucide-react';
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
  DEFAULT_TEXTBOOK_CHAPTERS,
  findLanguageByCode,
  OfflineLessonRecord,
  QuizAttemptRecord,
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

function BoliGuruShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  const [screen, setScreen] = useState<BoliScreen>('home');
  const [profile, setProfile] = useState<PersistedStudentProfile | null>(null);
  const [chapters, setChapters] = useState<TextbookChapter[]>(DEFAULT_TEXTBOOK_CHAPTERS);
  const [offlineLessons, setOfflineLessons] = useState<OfflineLessonRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([]);

  const [lastSpokenText, setLastSpokenText] = useState('');
  const [quizTopic, setQuizTopic] = useState('Plants & Nature');
  const [liveTopicHint, setLiveTopicHint] = useState<string>('');
  const [parentToast, setParentToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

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

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setOfflineLessons([]);
        setQuizAttempts([]);
        setScreen('home');
        setProfileLoadError(null);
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
        const [lessons, quizzes] = await Promise.all([
          loadSavedLessons(uid, board.shortName, loadedProfile.classLevel),
          loadQuizAttempts(uid),
        ]);
        setOfflineLessons(lessons);
        setQuizAttempts(quizzes);
      } else {
        setOfflineLessons([]);
        setQuizAttempts([]);
      }
    } catch (err) {
      setProfileLoadError(
        err instanceof Error ? err.message : 'Unable to load your student profile.',
      );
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

  const speakBoliGuru = useCallback(
    (text: string, bcp47?: string, languageName?: string, onEnd?: () => void) => {
      const clean = text.trim();
      if (!clean) return;
      setLastSpokenText(clean);
      engine.speak(clean, {
        languageCode: bcp47 || activeLanguage.bcp47,
        languageName: languageName || activeLanguage.englishName,
        rate: 0.94,
        pitch: 1.0,
        volume: 1.0,
        onEnd,
      });
    },
    [activeLanguage.bcp47, activeLanguage.englishName, engine],
  );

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
        console.error('Failed to sync profile settings:', err);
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
        console.error('Lesson sync failed:', err),
      );
      void incrementStudentProgress(user.uid, 1, 1).catch((err) =>
        console.error('Progress sync failed:', err),
      );
    },
    [activeBoard.shortName, activeLanguage.code, profile, user?.uid],
  );

  const handleAwardStars = useCallback(
    (delta: number) => {
      if (!user?.uid || delta <= 0) return;
      setProfile((prev) => (prev ? {...prev, stars: prev.stars + delta} : prev));
      void incrementStudentProgress(user.uid, delta, 0).catch((err) =>
        console.error('Star sync failed:', err),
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
        console.error('Quiz attempt sync failed:', err),
      );
    },
    [activeLanguage.code, user?.uid],
  );

  const handleDeleteAllData = useCallback(async () => {
    if (!user?.uid) return;
    engine.stopSpeaking();
    engine.stopListening();
    await deleteAllUserData(user.uid);
    setProfile(null);
    setOfflineLessons([]);
    setQuizAttempts([]);
    setChapters(DEFAULT_TEXTBOOK_CHAPTERS);
    setScreen('home');
  }, [engine, user?.uid]);

  const handleDiscoverChapters = useCallback(async () => {
    if (!profile) return;
    const resp = await fetch('/api/textbook/discover', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        classLevel: profile.classLevel,
        boardName: activeBoard.fullName,
        boardAuthority: activeBoard.authority,
        languageCode: activeLanguage.code,
        languageName: activeLanguage.englishName,
        languageNative: activeLanguage.nativeName,
      }),
    });
    const data = (await resp.json()) as {chapters?: TextbookChapter[]; error?: string};
    if (!resp.ok || !Array.isArray(data.chapters) || data.chapters.length === 0) {
      throw new Error(data.error || 'Could not load board textbooks.');
    }
    setChapters((prev) => {
      const downloadedPrev = prev.filter((c) => c.downloaded);
      const existingTitles = new Set(downloadedPrev.map((c) => c.title.toLowerCase()));
      const fresh = data.chapters!.filter((c) => !existingTitles.has(c.title.toLowerCase()));
      return [...fresh, ...downloadedPrev];
    });
  }, [
    activeBoard.authority,
    activeBoard.fullName,
    activeLanguage.code,
    activeLanguage.englishName,
    activeLanguage.nativeName,
    profile,
  ]);

  const downloadedCount = useMemo(
    () => chapters.filter((c) => c.downloaded).length,
    [chapters],
  );

  const recentTopics = useMemo(
    () => [
      ...offlineLessons.slice(0, 4).map((l) => l.title),
      ...quizAttempts.slice(0, 3).map((q) => q.topic),
    ],
    [offlineLessons, quizAttempts],
  );

  return (
    <div className="flex min-h-screen w-full items-start justify-center sm:px-3 sm:py-4">
      <main className="relative flex min-h-screen w-full max-w-[460px] flex-col overflow-hidden bg-[var(--bg-cream)] sm:min-h-[calc(100vh-32px)] sm:rounded-[34px] sm:border sm:border-[var(--bg-border)] sm:shadow-[0_24px_60px_rgba(74,25,0,0.14),0_4px_16px_rgba(0,0,0,0.06)]">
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
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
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
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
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
        {authReady && user && !isLoadingProfile && profile && (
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
                onSwitchLanguage={(langCode) => void handleUpdateSettings({languageCode: langCode})}
                onSpeak={speakBoliGuru}
                onStopSpeaking={engine.stopSpeaking}
                onStartListening={(onFinal) =>
                  engine.startListening({
                    languageCode: activeLanguage.bcp47,
                    languageName: activeLanguage.englishName,
                    continuous: false,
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
                chapters={chapters}
                isListening={engine.isListening}
                isTranscribing={engine.isTranscribing}
                sttSupported={engine.sttSupported}
                recognitionError={engine.recognitionError}
                onClearRecognitionError={engine.clearRecognitionError}
                onToggleDownload={(id) =>
                  setChapters((prev) =>
                    prev.map((c) => (c.id === id ? {...c, downloaded: !c.downloaded} : c)),
                  )
                }
                onDownloadAll={() =>
                  setChapters((prev) => prev.map((c) => ({...c, downloaded: true})))
                }
                onDiscoverChapters={handleDiscoverChapters}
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
