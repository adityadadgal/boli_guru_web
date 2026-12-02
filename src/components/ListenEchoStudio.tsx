import {
  ArrowUpRight,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {SUPPORTED_LANGUAGES} from '../data/phrases';
import {PhraseItem} from '../types/speech';
import {evaluatePronunciation} from '../utils/pronunciation';

interface ListenEchoStudioProps {
  sttSupported: boolean;
  isListening: boolean;
  languageCode: string;
  onChangeLanguage: (code: string) => void;
  interimTranscript: string;
  finalTranscript: string;
  onChangeFinalTranscript: (val: string) => void;
  recognitionError: string | null;
  audioLevels: number[];
  echoMode: boolean;
  onToggleEchoMode: () => void;
  continuousMode: boolean;
  onToggleContinuousMode: () => void;
  targetPhrase: PhraseItem;
  phrases: PhraseItem[];
  onSelectTargetPhrase: (phrase: PhraseItem) => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onClearTranscript: () => void;
  onSpeakText: (text: string, langCode?: string, rate?: number) => void;
  onSendToComposer: (text: string) => void;
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

export function ListenEchoStudio({
  sttSupported,
  isListening,
  languageCode,
  onChangeLanguage,
  interimTranscript,
  finalTranscript,
  onChangeFinalTranscript,
  recognitionError,
  audioLevels,
  echoMode,
  onToggleEchoMode,
  continuousMode,
  onToggleContinuousMode,
  targetPhrase,
  phrases,
  onSelectTargetPhrase,
  onStartListening,
  onStopListening,
  onClearTranscript,
  onSpeakText,
  onSendToComposer,
  bindControl,
}: ListenEchoStudioProps) {
  const [practiceTab, setPracticeTab] = useState<'echo' | 'drill'>('echo');

  const combinedTranscript = [finalTranscript, interimTranscript].filter(Boolean).join(' ').trim();

  const evaluation = useMemo(() => {
    if (!finalTranscript.trim()) return null;
    return evaluatePronunciation(targetPhrase.text, finalTranscript);
  }, [finalTranscript, targetPhrase.text]);

  return (
    <section aria-labelledby="listen-heading" className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="listen-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 text-balance dark:text-white"
          >
            Listen, Echo & Pronunciation Coach
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Capture live voice input, automatically talk back what you spoke for verification, or compare your speech word-for-word against a target phrase.
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/75 p-1 self-start dark:bg-slate-800">
          <button
            type="button"
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              practiceTab === 'echo'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
            {...bindControl('mode-echo-tab', 'Voice Echo mode', () => setPracticeTab('echo'), {
              role: 'Tab',
              hint: 'Freeform dictation with optional automatic speech echo',
            })}
          >
            Voice Dictation & Echo
          </button>
          <button
            type="button"
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              practiceTab === 'drill'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
            {...bindControl(
              'mode-drill-tab',
              'Pronunciation Drill mode',
              () => setPracticeTab('drill'),
              {
                role: 'Tab',
                hint: 'Practice reading a target phrase with word-by-word matching',
              },
            )}
          >
            Pronunciation Drill
          </button>
        </div>
      </div>

      {!sttSupported && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Browser speech recognition (Web Speech API) is unavailable in this browser. You can still type into the transcript box below to test Echo TalkBack and Pronunciation Comparison.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Stage: Live Microphone & Transcript */}
        <div className="space-y-6 lg:col-span-8">
          {/* Pronunciation Target Banner when Drill tab is active */}
          {practiceTab === 'drill' && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span>Target Phrase</span>
                  <span aria-hidden="true"> · </span>
                  <span>{targetPhrase.languageLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{targetPhrase.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    {...bindControl(
                      'drill-hear-normal',
                      'Hear target phrase',
                      () => onSpeakText(targetPhrase.text, targetPhrase.languageCode, 1.0),
                      {role: 'Button', hint: 'Plays the target phrase at normal speed'},
                    )}
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hear Guru</span>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    {...bindControl(
                      'drill-hear-slow',
                      'Hear target phrase slowly',
                      () => onSpeakText(targetPhrase.text, targetPhrase.languageCode, 0.72),
                      {role: 'Button', hint: 'Plays the target phrase at slow learning pace'},
                    )}
                  >
                    Slow (0.72×)
                  </button>
                </div>
              </div>

              <p className="mt-4 font-display text-2xl font-semibold text-slate-900 dark:text-white">
                {targetPhrase.text}
              </p>
              {targetPhrase.transliteration && (
                <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                  {targetPhrase.transliteration}
                </p>
              )}
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Meaning: {targetPhrase.translation}
              </p>
              {targetPhrase.tip && (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Articulation tip: {targetPhrase.tip}
                </p>
              )}
            </div>
          )}

          {/* Live Microphone Capture Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Live Microphone Capture
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {isListening
                    ? 'Listening now — speak clearly into your microphone.'
                    : 'Press Start Listening and speak in your chosen language.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="listen-lang-select" className="sr-only">
                  Recognition Language
                </label>
                <select
                  id="listen-lang-select"
                  value={languageCode}
                  onChange={(e) => onChangeLanguage(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} ({l.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Acoustic Level Meter */}
            <div
              aria-hidden="true"
              className="mt-6 flex h-16 items-end justify-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950"
            >
              {audioLevels.map((level, idx) => (
                <div
                  key={idx}
                  className={`w-2 rounded-full transition-transform duration-100 ${
                    isListening
                      ? 'bg-blue-700 dark:bg-blue-400'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={{
                    height: '100%',
                    transform: `scaleY(${isListening ? level : 0.14})`,
                    transformOrigin: 'bottom',
                  }}
                />
              ))}
            </div>

            {/* Mic Primary Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!sttSupported}
                  className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 cursor-pointer ${
                    isListening
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                  }`}
                  {...bindControl(
                    'mic-toggle-btn',
                    isListening ? 'Stop listening' : 'Start listening',
                    () => (isListening ? onStopListening() : onStartListening()),
                    {
                      role: 'Microphone button',
                      hint: isListening
                        ? 'Stops voice capture'
                        : 'Activates microphone to capture speech',
                    },
                  )}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isListening ? 'Stop Listening' : 'Start Listening'}</span>
                </button>

                <button
                  type="button"
                  disabled={!combinedTranscript}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  {...bindControl(
                    'echo-replay-btn',
                    'Speak back transcript',
                    () => onSpeakText(combinedTranscript, languageCode),
                    {role: 'Button', hint: 'Reads your captured transcript aloud'},
                  )}
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Echo Back</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!combinedTranscript}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  {...bindControl(
                    'send-to-speak-btn',
                    'Open in Speak Studio',
                    () => onSendToComposer(combinedTranscript),
                    {role: 'Button', hint: 'Copies transcript into the main Speak composer'},
                  )}
                >
                  <span>Open in Speak</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!combinedTranscript && !recognitionError}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  {...bindControl('clear-transcript-btn', 'Clear transcript', onClearTranscript, {
                    role: 'Button',
                    hint: 'Clears the captured speech text',
                  })}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {recognitionError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{recognitionError}</span>
              </div>
            )}

            {/* Editable Transcript Area */}
            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="transcript-editor" className="font-semibold text-slate-700 dark:text-slate-300">
                  Recognized Transcript
                </label>
                {interimTranscript && (
                  <span className="text-blue-700 dark:text-blue-400">
                    Hearing: “{interimTranscript}”
                  </span>
                )}
              </div>
              <textarea
                id="transcript-editor"
                rows={4}
                value={finalTranscript}
                onChange={(e) => onChangeFinalTranscript(e.target.value)}
                placeholder="Your spoken words appear here in real time. You can also type or edit manually."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:focus:border-blue-400"
              />
            </div>

            {/* Word-by-Word Pronunciation Alignment Results */}
            {practiceTab === 'drill' && evaluation && (
              <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        evaluation.accuracyPercent >= 80
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Word Match Breakdown
                    </h3>
                  </div>
                  <div className="text-xs font-mono text-slate-600 tabular-nums dark:text-slate-300">
                    <span>{evaluation.accuracyPercent}% word alignment</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {evaluation.matchedCount}/{evaluation.totalCount} words matched
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {evaluation.words.map((item, idx) => {
                    const styles =
                      item.status === 'matched'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : item.status === 'close'
                          ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                          : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200';
                    const statusText =
                      item.status === 'matched'
                        ? 'Matched'
                        : item.status === 'close'
                          ? `Close (${item.spoken})`
                          : 'Missed';
                    return (
                      <div
                        key={`${item.target}-${idx}`}
                        className={`rounded-lg border px-3 py-1.5 text-sm ${styles}`}
                      >
                        <div className="font-medium">{item.target}</div>
                        <div className="text-[11px] opacity-80">{statusText}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Deck: Echo Preferences & Practice Phrase Picker */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Echo & Capture Behavior
            </h2>

            <div className="mt-4 space-y-4">
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                    Auto Echo TalkBack
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Automatically speak back recognized words once you pause speaking.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={echoMode}
                  onChange={onToggleEchoMode}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                      Continuous Listening
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      Keep microphone open across multiple sentences until you press Stop.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={continuousMode}
                    onChange={onToggleContinuousMode}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Choose Drill Phrase
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select a phrase to load it into the Pronunciation Drill and switch recognition language automatically.
            </p>
            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
              {phrases.map((phrase) => {
                const selected = phrase.id === targetPhrase.id;
                return (
                  <button
                    key={phrase.id}
                    type="button"
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/50'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60'
                    }`}
                    {...bindControl(
                      `drill-pick-${phrase.id}`,
                      `Select phrase: ${phrase.translation}`,
                      () => {
                        onSelectTargetPhrase(phrase);
                        onChangeLanguage(phrase.languageCode);
                        setPracticeTab('drill');
                      },
                      {role: 'Phrase option', hint: `Practice ${phrase.languageLabel} phrase`},
                    )}
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {phrase.text}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{phrase.languageLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{phrase.translation}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
