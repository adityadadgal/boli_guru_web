import {
  BookmarkPlus,
  Copy,
  Check,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {SUPPORTED_LANGUAGES} from '../data/phrases';
import {SpeechHistoryEntry, SpeechSettings} from '../types/speech';

interface SpeakStudioProps {
  text: string;
  onChangeText: (value: string) => void;
  settings: SpeechSettings;
  onUpdateSettings: (patch: Partial<SpeechSettings>) => void;
  voices: SpeechSynthesisVoice[];
  ttsSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  activeCharIndex: number;
  speakingText: string;
  history: SpeechHistoryEntry[];
  onSpeak: (text?: string, overrideRate?: number) => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onSaveToPhrasebook: (text: string, languageCode: string) => void;
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

interface WordSpan {
  word: string;
  start: number;
  end: number;
}

function splitWordSpans(input: string): WordSpan[] {
  const spans: WordSpan[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    spans.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return spans;
}

export function SpeakStudio({
  text,
  onChangeText,
  settings,
  onUpdateSettings,
  voices,
  ttsSupported,
  isSpeaking,
  isPaused,
  activeCharIndex,
  speakingText,
  history,
  onSpeak,
  onPause,
  onResume,
  onStop,
  onSaveToPhrasebook,
  bindControl,
}: SpeakStudioProps) {
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedLanguage = useMemo(
    () =>
      SUPPORTED_LANGUAGES.find((l) => l.code === settings.languageCode) || SUPPORTED_LANGUAGES[0],
    [settings.languageCode],
  );

  const matchingVoices = useMemo(() => {
    const prefix = settings.languageCode.split('-')[0].toLowerCase();
    const exact = voices.filter((v) => v.lang.toLowerCase() === settings.languageCode.toLowerCase());
    const family = voices.filter(
      (v) =>
        v.lang.toLowerCase().startsWith(prefix) &&
        v.lang.toLowerCase() !== settings.languageCode.toLowerCase(),
    );
    const others = voices.filter((v) => !v.lang.toLowerCase().startsWith(prefix));
    return {exact, family, others};
  }, [settings.languageCode, voices]);

  const wordSpans = useMemo(() => splitWordSpans(speakingText || text), [speakingText, text]);
  const wordCount = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/).length : 0),
    [text],
  );

  const handleLanguageChange = (code: string) => {
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    const preferredVoice = voices.find((v) => v.lang.toLowerCase() === code.toLowerCase());
    onUpdateSettings({
      languageCode: code,
      voiceURI: preferredVoice ? preferredVoice.voiceURI : '',
    });
    if (langObj && (!text.trim() || SUPPORTED_LANGUAGES.some((l) => l.sampleText === text.trim()))) {
      onChangeText(langObj.sampleText);
    }
  };

  const handleCopy = async () => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable in restricted iframe
    }
  };

  const handleSavePhrase = () => {
    if (!text.trim()) return;
    onSaveToPhrasebook(text.trim(), settings.languageCode);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const recentTts = history.slice(0, 5);

  return (
    <section aria-labelledby="speak-heading" className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="speak-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 text-balance dark:text-white"
          >
            Speak & Read Aloud
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Synthesize natural multilingual speech with live word tracking, custom pace, and instant TalkBack readout.
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          <span>{selectedLanguage.label}</span>
          <span aria-hidden="true"> · </span>
          <span>{settings.languageCode}</span>
          <span aria-hidden="true"> · </span>
          <span>{voices.length} browser voices detected</span>
        </div>
      </div>

      {!ttsSupported && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
        >
          Speech synthesis is not supported by this browser. Try a recent version of Chrome, Edge, or Safari.
        </div>
      )}

      {/* Two-zone studio layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Zone (Primary Speech Stage) */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
              <label
                htmlFor="boli-speech-input"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Speech Composer
              </label>

              {/* Language selector tabs for quick Indian & English switching */}
              <div className="flex items-center gap-2">
                <label htmlFor="speak-lang-select" className="sr-only">
                  Speech Language
                </label>
                <select
                  id="speak-lang-select"
                  value={settings.languageCode}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} — {lang.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              id="boli-speech-input"
              rows={5}
              value={text}
              onChange={(e) => onChangeText(e.target.value)}
              placeholder="Type or paste any sentence in Hindi, Marathi, Tamil, Bengali, Gujarati, Telugu, Kannada, or English..."
              className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:bg-slate-950"
            />

            {/* Live Word-by-Word Reading Strip */}
            {isSpeaking && wordSpans.length > 0 && (
              <div
                aria-live="polite"
                className="mt-4 rounded-lg border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/40"
              >
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-blue-800 dark:text-blue-300">
                  <span>{isPaused ? 'Paused' : 'Reading aloud'}</span>
                  <span className="font-mono tabular-nums">{settings.rate.toFixed(2)}× speed</span>
                </div>
                <p className="text-base leading-relaxed text-slate-800 dark:text-slate-200">
                  {wordSpans.map((span, idx) => {
                    const isCurrent =
                      activeCharIndex >= span.start && activeCharIndex < span.end + 1;
                    return (
                      <span
                        key={`${span.start}-${idx}`}
                        className={`mr-1.5 inline-block rounded px-1 transition-colors ${
                          isCurrent
                            ? 'bg-blue-700 text-white font-semibold dark:bg-amber-400 dark:text-slate-950'
                            : ''
                        }`}
                      >
                        {span.word}
                      </span>
                    );
                  })}
                </p>
              </div>
            )}

            {/* Action Toolbar */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                {!isSpeaking ? (
                  <button
                    type="button"
                    disabled={!ttsSupported || !text.trim()}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                    {...bindControl('speak-play-btn', 'Speak text aloud', () => onSpeak(), {
                      role: 'Primary button',
                      hint: 'Reads the composed text aloud',
                    })}
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>Speak Aloud</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-600"
                      {...bindControl(
                        'speak-pause-btn',
                        isPaused ? 'Resume reading' : 'Pause reading',
                        () => (isPaused ? onResume() : onPause()),
                        {role: 'Button', hint: isPaused ? 'Continue speech playback' : 'Pause speech playback'},
                      )}
                    >
                      {isPaused ? (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isPaused ? 'Resume' : 'Pause'}</span>
                    </button>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
                      {...bindControl('speak-stop-btn', 'Stop speech', onStop, {
                        role: 'Button',
                        hint: 'Immediately silences speech',
                      })}
                    >
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>Stop</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={!ttsSupported || !text.trim()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  {...bindControl(
                    'speak-slow-btn',
                    'Speak slowly at 0.75 speed',
                    () => onSpeak(text, 0.75),
                    {role: 'Button', hint: 'Reads clearly at 0.75x speed for pronunciation clarity'},
                  )}
                >
                  <span>Slow (0.75×)</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!text.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  {...bindControl('speak-save-phrase', 'Save to phrasebook', handleSavePhrase, {
                    role: 'Button',
                    hint: 'Stores current text in your custom phrasebook',
                  })}
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savedNotice ? 'Saved' : 'Save Phrase'}</span>
                </button>
                <button
                  type="button"
                  disabled={!text.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  {...bindControl('speak-copy-btn', 'Copy text', handleCopy, {
                    role: 'Button',
                    hint: 'Copies text to clipboard',
                  })}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={!text}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  {...bindControl('speak-clear-btn', 'Clear text', () => onChangeText(''), {
                    role: 'Button',
                    hint: 'Clears the text composer',
                  })}
                >
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-slate-500 tabular-nums dark:text-slate-400">
              <span>
                {wordCount} {wordCount === 1 ? 'word' : 'words'} · {text.length} characters
              </span>
              <button
                type="button"
                onClick={() => onChangeText(selectedLanguage.sampleText)}
                className="text-blue-700 hover:underline cursor-pointer dark:text-blue-400"
              >
                Load {selectedLanguage.label} sample
              </button>
            </div>
          </div>

          {/* Recent Spoken History */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Recent Speech History
              </h2>
              <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {recentTts.length} recent entries
              </span>
            </div>

            {recentTts.length === 0 ? (
              <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                Spoken phrases and voice transcripts will appear here for one-tap replay.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTts.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {entry.text}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <span>{entry.type === 'tts' ? 'Spoken' : entry.type === 'echo' ? 'Echoed' : 'Recognized'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.languageCode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {new Date(entry.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      {...bindControl(
                        `history-replay-${entry.id}`,
                        `Replay: ${entry.text.slice(0, 40)}`,
                        () => {
                          onChangeText(entry.text);
                          onSpeak(entry.text);
                        },
                        {role: 'Replay button', hint: 'Loads and speaks this utterance again'},
                      )}
                    >
                      Replay
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right Zone (Voice Parameters & Calibration Deck) */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Voice & Prosody
              </h2>
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:text-slate-200"
                {...bindControl(
                  'voice-reset-btn',
                  'Reset voice settings',
                  () => onUpdateSettings({rate: 1, pitch: 1, volume: 1}),
                  {role: 'Reset button', hint: 'Restores default rate, pitch, and volume'},
                )}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="space-y-5">
              {/* Voice Picker */}
              <div>
                <label
                  htmlFor="voice-picker"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Synthesizer Voice
                </label>
                <select
                  id="voice-picker"
                  value={settings.voiceURI}
                  onChange={(e) => onUpdateSettings({voiceURI: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Automatic ({selectedLanguage.label})</option>
                  {matchingVoices.exact.length > 0 && (
                    <optgroup label={`Matching ${selectedLanguage.label}`}>
                      {matchingVoices.exact.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {matchingVoices.family.length > 0 && (
                    <optgroup label="Related Language Voices">
                      {matchingVoices.family.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {matchingVoices.others.length > 0 && (
                    <optgroup label="All System Voices">
                      {matchingVoices.others.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {/* Rate Slider */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <label htmlFor="rate-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                    Speech Rate
                  </label>
                  <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {settings.rate.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="rate-slider"
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={settings.rate}
                  onChange={(e) => onUpdateSettings({rate: parseFloat(e.target.value)})}
                  className="boli-slider w-full"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>0.50× Slow</span>
                  <span>1.00× Normal</span>
                  <span>1.80× Fast</span>
                </div>
              </div>

              {/* Pitch Slider */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <label htmlFor="pitch-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                    Voice Pitch
                  </label>
                  <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {settings.pitch.toFixed(2)}
                  </span>
                </div>
                <input
                  id="pitch-slider"
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={settings.pitch}
                  onChange={(e) => onUpdateSettings({pitch: parseFloat(e.target.value)})}
                  className="boli-slider w-full"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>0.60 Deep</span>
                  <span>1.00 Neutral</span>
                  <span>1.60 Bright</span>
                </div>
              </div>

              {/* Volume Slider */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <label htmlFor="volume-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                    Output Volume
                  </label>
                  <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                    {Math.round(settings.volume * 100)}%
                  </span>
                </div>
                <input
                  id="volume-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  onChange={(e) => onUpdateSettings({volume: parseFloat(e.target.value)})}
                  className="boli-slider w-full"
                />
              </div>
            </div>
          </div>

          {/* Quick Language Samples */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Quick Language Switch
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Select a language to load its greeting and matching voice profile.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {SUPPORTED_LANGUAGES.slice(0, 8).map((lang) => {
                const active = settings.languageCode === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                    {...bindControl(
                      `quick-lang-${lang.code}`,
                      `${lang.label}, ${lang.nativeName}`,
                      () => {
                        handleLanguageChange(lang.code);
                        onChangeText(lang.sampleText);
                      },
                      {role: 'Language button', hint: `Switch composer to ${lang.label}`},
                    )}
                  >
                    <div className="truncate font-medium">{lang.nativeName}</div>
                    <div className="truncate text-[11px] opacity-75">{lang.label}</div>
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
