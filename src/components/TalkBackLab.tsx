import {
  ArrowLeft,
  ArrowRight,
  Contrast,
  Ear,
  Keyboard,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useState} from 'react';
import {TalkBackAnnouncement} from '../hooks/useTalkBack';
import {TalkBackConfig} from '../types/speech';

interface TalkBackLabProps {
  config: TalkBackConfig;
  onUpdateConfig: (patch: Partial<TalkBackConfig>) => void;
  onToggleTalkBack: () => void;
  lastAnnouncement: TalkBackAnnouncement | null;
  onMoveFocus: (dir: 1 | -1) => void;
  onStopSpeech: () => void;
  onAnnounceSample: (text: string) => void;
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

const SHORTCUTS = [
  {keys: 'Alt + →', action: 'Move TalkBack focus to the next control and read it aloud'},
  {keys: 'Alt + ←', action: 'Move TalkBack focus to the previous control and read it aloud'},
  {keys: 'Alt + R', action: 'Read current page heading and navigation summary'},
  {keys: 'Escape / Alt + S', action: 'Immediately silence active speech playback'},
];

export function TalkBackLab({
  config,
  onUpdateConfig,
  onToggleTalkBack,
  lastAnnouncement,
  onMoveFocus,
  onStopSpeech,
  onAnnounceSample,
  bindControl,
}: TalkBackLabProps) {
  const [sandboxLog, setSandboxLog] = useState<string>(
    'Select any rehearsal tile below to test TalkBack narration, earcons, and two-step activation.',
  );

  return (
    <section aria-labelledby="talkback-heading" className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="talkback-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 text-balance dark:text-white"
          >
            TalkBack Accessibility & Screen Reader
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Configure Android TalkBack-style spoken feedback, explore-by-hover focus, two-step activation, acoustic earcons, and high-contrast readability.
          </p>
        </div>

        <button
          type="button"
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            config.enabled
              ? 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-amber-400 dark:text-slate-950'
              : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900'
          }`}
          {...bindControl(
            'lab-main-toggle',
            config.enabled ? 'Disable TalkBack mode' : 'Enable TalkBack mode',
            onToggleTalkBack,
            {role: 'Switch', hint: 'Toggles global spoken navigation across Boli-Guru'},
          )}
        >
          <Ear className="h-4 w-4" aria-hidden="true" />
          <span>{config.enabled ? 'TalkBack Active' : 'Turn On TalkBack'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: TalkBack Behavior Controls */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Spoken Navigation Preferences
            </h2>

            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              <label className="flex items-start justify-between gap-4 py-4 first:pt-0 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Explore by Hover & Focus
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Read each button’s accessible label and hint when hovered or focused via keyboard.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.exploreByHover}
                  onChange={(e) => onUpdateConfig({exploreByHover: e.target.checked})}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="flex items-start justify-between gap-4 py-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Two-Step Select & Double-Tap Activation
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Mirrors Android TalkBack: first tap selects and announces the button; second tap activates it.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.doubleTapToActivate}
                  onChange={(e) => onUpdateConfig({doubleTapToActivate: e.target.checked})}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <label className="flex items-start justify-between gap-4 py-4 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Tactile Audio Earcons
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Play subtle synthesized audio cues on focus move, activation, and microphone start or stop.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={config.earconsEnabled}
                  onChange={(e) => onUpdateConfig({earconsEnabled: e.target.checked})}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Announcement Verbosity
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Detailed includes control role and usage hint; concise reads only the label.
                  </span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  {(['concise', 'detailed'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onUpdateConfig({verbosity: level})}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                        config.verbosity === level
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="flex items-start gap-2.5">
                  <Contrast className="mt-0.5 h-4 w-4 text-slate-500" aria-hidden="true" />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      High-Contrast Dark Theme
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      Switches the interface to deep slate with bright gold TalkBack selection frames.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  aria-label="Toggle high-contrast dark theme"
                  checked={config.highContrast}
                  onChange={(e) => onUpdateConfig({highContrast: e.target.checked})}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Interface Text Scale
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    Increase typography size across all screens for low-vision legibility.
                  </span>
                </div>
                <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  {([100, 115, 130] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => onUpdateConfig({fontScale: scale})}
                      className={`rounded-md px-3 py-1.5 text-xs font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                        config.fontScale === scale
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Rehearsal Deck */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Interactive TalkBack Rehearsal Pad
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Test step-by-step focus traversal and spoken control cues right here.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onMoveFocus(-1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => onMoveFocus(1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onStopSpeech}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Silence</span>
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-left transition-colors hover:border-blue-500 hover:bg-white cursor-pointer dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-400"
                {...bindControl(
                  'rehearsal-greeting',
                  'Speak Hindi Greeting',
                  () => {
                    const msg = 'नमस्ते, मैं बोली-गुरु हूँ।';
                    setSandboxLog(`Activated: "${msg}" (Hindi greeting read aloud)`);
                    onAnnounceSample(msg);
                  },
                  {role: 'Rehearsal tile', hint: 'Speaks a Hindi introduction'},
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Hindi Greeting
                  </span>
                  <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  नमस्ते, मैं बोली-गुरु हूँ।
                </p>
              </button>

              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-left transition-colors hover:border-blue-500 hover:bg-white cursor-pointer dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-400"
                {...bindControl(
                  'rehearsal-time',
                  'Announce Current Time',
                  () => {
                    const timeStr = new Date().toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    });
                    const msg = `The current time is ${timeStr}.`;
                    setSandboxLog(`Activated: ${msg}`);
                    onAnnounceSample(msg);
                  },
                  {role: 'Rehearsal tile', hint: 'Reads the current local time aloud'},
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Read Time
                  </span>
                  <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Speaks current local clock time
                </p>
              </button>

              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-left transition-colors hover:border-blue-500 hover:bg-white cursor-pointer dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-blue-400"
                {...bindControl(
                  'rehearsal-confirm',
                  'Confirm Accessibility Check',
                  () => {
                    const msg = 'TalkBack audio output and focus cursor are working properly.';
                    setSandboxLog(`Activated: ${msg}`);
                    onAnnounceSample(msg);
                  },
                  {role: 'Rehearsal tile', hint: 'Verifies spoken readout'},
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    Audio Check
                  </span>
                  <Volume2 className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Verifies screen-reader voice clarity
                </p>
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-600 dark:text-slate-300">{sandboxLog}</p>
          </div>
        </div>

        {/* Right: Live Caption Monitor & Keyboard Shortcuts */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Live TalkBack Speech Caption
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Visual transcript of the most recent screen-reader announcement sent to the ARIA live region.
            </p>
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
              {lastAnnouncement ? (
                <>
                  <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    <span>{lastAnnouncement.role || 'Announcement'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {new Date(lastAnnouncement.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {lastAnnouncement.text}
                  </p>
                  {lastAnnouncement.hint && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Hint: {lastAnnouncement.hint}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Enable TalkBack and focus or hover any button to observe live spoken captions here.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Keyboard className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Keyboard Navigation Gestures
              </h2>
            </div>
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="py-3 first:pt-0 last:pb-0">
                  <kbd className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {item.keys}
                  </kbd>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.action}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
