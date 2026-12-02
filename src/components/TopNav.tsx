import {Ear, EarOff} from 'lucide-react';
import {AppSection} from '../types/speech';

interface TopNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  talkBackEnabled: boolean;
  onToggleTalkBack: () => void;
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

const NAV_ITEMS: {id: AppSection; label: string; tbHint: string}[] = [
  {id: 'speak', label: 'Speak', tbHint: 'Open text-to-speech studio'},
  {id: 'listen', label: 'Listen & Echo', tbHint: 'Open speech recognition and pronunciation coach'},
  {id: 'phrases', label: 'Phrasebook', tbHint: 'Open multilingual quick phraseboard'},
  {id: 'talkback', label: 'TalkBack', tbHint: 'Configure TalkBack accessibility and gestures'},
  {id: 'blueprint', label: 'Angular & Java', tbHint: 'Inspect and export the Angular and Java Spring Boot project'},
];

export function TopNav({
  activeSection,
  onSelectSection,
  talkBackEnabled,
  onToggleTalkBack,
  bindControl,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer dark:text-white"
          {...bindControl('nav-brand', 'Boli-Guru Home', () => onSelectSection('speak'), {
            role: 'Home link',
            hint: 'Return to Speak studio',
          })}
        >
          Boli-Guru
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-blue-700 font-semibold dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
                {...bindControl(
                  `nav-${item.id}`,
                  `${item.label}${isActive ? ', current tab' : ''}`,
                  () => onSelectSection(item.id),
                  {role: 'Navigation tab', hint: item.tbHint},
                )}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-700 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            aria-pressed={talkBackEnabled}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              talkBackEnabled
                ? 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
            }`}
            {...bindControl(
              'nav-talkback-toggle',
              talkBackEnabled ? 'TalkBack Active' : 'Enable TalkBack',
              onToggleTalkBack,
              {
                role: 'Toggle button',
                hint: talkBackEnabled
                  ? 'Turn off TalkBack spoken feedback'
                  : 'Turn on TalkBack spoken feedback and keyboard navigation',
              },
            )}
          >
            {talkBackEnabled ? (
              <Ear className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <EarOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{talkBackEnabled ? 'TalkBack On' : 'Enable TalkBack'}</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-slate-100 px-6 py-2.5 text-sm font-medium dark:border-slate-800"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
                isActive
                  ? 'border-b-2 border-blue-700 text-blue-700 font-semibold dark:border-blue-400 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
