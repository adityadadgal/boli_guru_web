/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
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
import {
  ALL_INDIAN_BOARDS,
  DEFAULT_TEXTBOOK_CHAPTERS,
  findLanguageByCode,
  OfflineLessonRecord,
  QuizAttemptRecord,
  StudentProfile,
  TextbookChapter,
} from './data/boliGuruData';
import {useSpeechEngine} from './hooks/useSpeechEngine';

const PROFILE_KEY = 'boliguru_profile_v4';
const LESSONS_KEY = 'boliguru_offline_lessons_v4';
const CHAPTERS_KEY = 'boliguru_chapters_v4';
const QUIZZES_KEY = 'boliguru_quiz_attempts_v4';

const DEFAULT_PROFILE: StudentProfile = {
  childName: 'Aarav',
  classLevel: 3,
  boardCode: 'MSBSHSE',
  languageCode: 'mr',
  stars: 12,
  sessionsCompleted: 3,
};

function loadSaved<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? {...fallback, ...JSON.parse(raw)} : fallback;
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [screen, setScreen] = useState<BoliScreen>('home');
  const [profile, setProfile] = useState<StudentProfile>(() =>
    loadSaved<StudentProfile>(PROFILE_KEY, DEFAULT_PROFILE),
  );
  const [parentLangCode, setParentLangCode] = useState<string>(() => profile.languageCode);
  const [chapters, setChapters] = useState<TextbookChapter[]>(() =>
    loadArray<TextbookChapter>(CHAPTERS_KEY, DEFAULT_TEXTBOOK_CHAPTERS),
  );
  const [offlineLessons, setOfflineLessons] = useState<OfflineLessonRecord[]>(() =>
    loadArray<OfflineLessonRecord>(LESSONS_KEY, [
      {
        id: 'seed-1',
        title: 'पाऊस आला! (कविता)',
        languageCode: 'mr',
        boardShort: 'Maharashtra State Board',
        classLevel: 3,
        spokenText: DEFAULT_TEXTBOOK_CHAPTERS[0].recitationText,
        savedAt: Date.now() - 3600 * 1000,
      },
    ]),
  );
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>(() =>
    loadArray<QuizAttemptRecord>(QUIZZES_KEY, []),
  );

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
    () => findLanguageByCode(profile.languageCode),
    [profile.languageCode],
  );

  const parentLanguage = useMemo(
    () => findLanguageByCode(parentLangCode),
    [parentLangCode],
  );

  const activeBoard = useMemo(
    () => ALL_INDIAN_BOARDS.find((b) => b.code === profile.boardCode) || ALL_INDIAN_BOARDS[0],
    [profile.boardCode],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LESSONS_KEY, JSON.stringify(offlineLessons.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [offlineLessons]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAPTERS_KEY, JSON.stringify(chapters));
    } catch {
      // ignore
    }
  }, [chapters]);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizAttempts.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [quizAttempts]);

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

  const handleSaveOfflineLesson = useCallback(
    (title: string, spokenText: string, storyText?: string) => {
      setOfflineLessons((prev) => [
        {
          id: `lesson-${Date.now()}`,
          title,
          languageCode: activeLanguage.code,
          boardShort: activeBoard.shortName,
          classLevel: profile.classLevel,
          spokenText,
          storyText,
          savedAt: Date.now(),
        },
        ...prev.slice(0, 19),
      ]);
      setProfile((prev) => ({
        ...prev,
        sessionsCompleted: prev.sessionsCompleted + 1,
        stars: prev.stars + 1,
      }));
    },
    [activeBoard.shortName, activeLanguage.code, profile.classLevel],
  );

  const handleDiscoverChapters = useCallback(async () => {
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
    profile.classLevel,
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
            onSwitchLanguage={(langCode) =>
              setProfile((prev) => ({...prev, languageCode: langCode}))
            }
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
            onAwardStars={(delta) =>
              setProfile((prev) => ({
                ...prev,
                stars: prev.stars + delta,
              }))
            }
            onSaveQuizAttempt={(attempt) =>
              setQuizAttempts((prev) => [
                {
                  ...attempt,
                  id: `quiz-${Date.now()}`,
                  completedAt: Date.now(),
                },
                ...prev.slice(0, 19),
              ])
            }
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
            language={activeLanguage}
            parentLanguage={parentLanguage}
            board={activeBoard}
            recentTopics={recentTopics}
            toastMessage={parentToast}
            isLoadingSpeech={engine.isLoadingSpeech}
            onOpenParentLanguagePicker={() => setParentLangSheetOpen(true)}
            onSpeak={speakBoliGuru}
            onOpenEditDialog={() => setEditDialogOpen(true)}
            onResetAllData={() => {
              setProfile(DEFAULT_PROFILE);
              setOfflineLessons([]);
              setQuizAttempts([]);
              setChapters(DEFAULT_TEXTBOOK_CHAPTERS);
              showParentToast('Student data and offline pack have been reset.');
            }}
            onBack={() => navigate('home')}
          />
        )}
      </main>

      <BoardPickerSheet
        open={boardSheetOpen}
        selectedCode={profile.boardCode}
        onSelect={(b) => setProfile((prev) => ({...prev, boardCode: b.code}))}
        onClose={() => setBoardSheetOpen(false)}
      />

      <LanguagePickerSheet
        open={langSheetOpen}
        title="Select Learning Language"
        selectedCode={profile.languageCode}
        onSelect={(l) => setProfile((prev) => ({...prev, languageCode: l.code}))}
        onClose={() => setLangSheetOpen(false)}
      />

      <LanguagePickerSheet
        open={parentLangSheetOpen}
        title="Select Parent Report Language"
        selectedCode={parentLangCode}
        onSelect={(l) => setParentLangCode(l.code)}
        onClose={() => setParentLangSheetOpen(false)}
      />

      <EditStudentDialog
        open={editDialogOpen}
        profile={profile}
        onSave={(patch) => {
          setProfile((prev) => ({...prev, ...patch}));
          showParentToast('Student details updated and synced.');
        }}
        onClose={() => setEditDialogOpen(false)}
      />
    </div>
  );
}
