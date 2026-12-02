import {useCallback, useEffect, useRef, useState} from 'react';
import {TalkBackConfig} from '../types/speech';
import {playEarcon} from '../utils/earcons';

const TALKBACK_STORAGE_KEY = 'boli-guru-talkback-config-v1';

const DEFAULT_TALKBACK_CONFIG: TalkBackConfig = {
  enabled: false,
  exploreByHover: true,
  doubleTapToActivate: false,
  earconsEnabled: true,
  verbosity: 'detailed',
  highContrast: false,
  fontScale: 100,
};

function loadInitialConfig(): TalkBackConfig {
  if (typeof window === 'undefined') return DEFAULT_TALKBACK_CONFIG;
  try {
    const raw = window.localStorage.getItem(TALKBACK_STORAGE_KEY);
    if (!raw) return DEFAULT_TALKBACK_CONFIG;
    return {...DEFAULT_TALKBACK_CONFIG, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_TALKBACK_CONFIG;
  }
}

export interface TalkBackAnnouncement {
  id: number;
  text: string;
  role?: string;
  hint?: string;
  timestamp: number;
}

export function useTalkBack(
  speakSystem: (text: string) => void,
  stopSpeech: () => void,
) {
  const [config, setConfig] = useState<TalkBackConfig>(loadInitialConfig);
  const [lastAnnouncement, setLastAnnouncement] = useState<TalkBackAnnouncement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const lastSpokenRef = useRef<{key: string; time: number}>({key: '', time: 0});

  useEffect(() => {
    try {
      window.localStorage.setItem(TALKBACK_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
  }, [config]);

  // Apply root visual classes (dark/high-contrast, talkback cursor mode, font scale)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', config.highContrast);
    root.classList.toggle('talkback-enabled', config.enabled);
    root.style.fontSize = `${config.fontScale}%`;
    return () => {
      root.style.fontSize = '100%';
    };
  }, [config.highContrast, config.enabled, config.fontScale]);

  const updateConfig = useCallback((patch: Partial<TalkBackConfig>) => {
    setConfig((prev) => ({...prev, ...patch}));
  }, []);

  const announce = useCallback(
    (
      label: string,
      opts: {role?: string; hint?: string; force?: boolean; earcon?: 'focus' | 'activate'} = {},
    ) => {
      if (!config.enabled && !opts.force) return;

      const composed =
        config.verbosity === 'detailed'
          ? [label, opts.role, opts.hint].filter(Boolean).join('. ')
          : label;

      const now = Date.now();
      if (
        !opts.force &&
        lastSpokenRef.current.key === composed &&
        now - lastSpokenRef.current.time < 550
      ) {
        return;
      }
      lastSpokenRef.current = {key: composed, time: now};

      if (opts.earcon) {
        playEarcon(opts.earcon, config.earconsEnabled);
      }

      setLastAnnouncement({
        id: now,
        text: label,
        role: opts.role,
        hint: opts.hint,
        timestamp: now,
      });

      speakSystem(composed);
    },
    [config.earconsEnabled, config.enabled, config.verbosity, speakSystem],
  );

  const toggleTalkBack = useCallback(() => {
    setConfig((prev) => {
      const nextEnabled = !prev.enabled;
      if (nextEnabled) {
        playEarcon('activate', prev.earconsEnabled);
        const msg =
          'TalkBack enabled. Focus or hover any control to hear it read aloud. Press Escape to silence speech.';
        setLastAnnouncement({
          id: Date.now(),
          text: msg,
          role: 'Screen Reader',
          timestamp: Date.now(),
        });
        speakSystem(msg);
      } else {
        stopSpeech();
        playEarcon('listenStop', prev.earconsEnabled);
        setSelectedId(null);
      }
      return {...prev, enabled: nextEnabled};
    });
  }, [speakSystem, stopSpeech]);

  // Move focus through TalkBack-annotated interactive elements (Alt+Right / Alt+Left)
  const moveFocus = useCallback(
    (direction: 1 | -1) => {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>('[data-tb-label]:not([disabled])'),
      ).filter((el) => el.offsetParent !== null);

      if (nodes.length === 0) return;

      const currentIndex = nodes.findIndex(
        (el) => el === document.activeElement || el.getAttribute('data-tb-id') === selectedId,
      );
      const nextIndex =
        currentIndex === -1
          ? direction === 1
            ? 0
            : nodes.length - 1
          : (currentIndex + direction + nodes.length) % nodes.length;

      const target = nodes[nextIndex];
      target.focus({preventScroll: false});
      target.scrollIntoView({behavior: 'smooth', block: 'nearest'});
      const tbId = target.getAttribute('data-tb-id');
      if (tbId) setSelectedId(tbId);

      const label = target.getAttribute('data-tb-label') || target.innerText || 'Control';
      const role = target.getAttribute('data-tb-role') || 'Button';
      const hint =
        target.getAttribute('data-tb-hint') ||
        (config.doubleTapToActivate ? 'Tap again to activate' : 'Press Enter or click to activate');

      announce(label, {role, hint, force: true, earcon: 'focus'});
    },
    [announce, config.doubleTapToActivate, selectedId],
  );

  // Global TalkBack keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        return;
      }
      if (!config.enabled) return;

      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        moveFocus(1);
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        moveFocus(-1);
      } else if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        const heading = document.querySelector('main h1, main h2')?.textContent?.trim();
        announce(
          heading
            ? `Current view: ${heading}. Use Alt with Left or Right arrows to step through controls.`
            : 'Boli-Guru workspace active. Use Alt with Left or Right arrows to step through controls.',
          {role: 'Summary', force: true, earcon: 'focus'},
        );
      } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        stopSpeech();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [announce, config.enabled, moveFocus, stopSpeech]);

  /**
   * Produces accessible TalkBack event handlers for any interactive element.
   * When doubleTapToActivate is enabled, the first tap selects & announces the control,
   * and the second tap executes onActivate (matching Android TalkBack behavior).
   */
  const bindControl = useCallback(
    (
      id: string,
      label: string,
      onActivate: () => void,
      opts: {role?: string; hint?: string} = {},
    ) => {
      const role = opts.role || 'Button';
      const hint =
        opts.hint ||
        (config.doubleTapToActivate ? 'Double-tap to activate' : 'Activate');

      return {
        'data-tb-id': id,
        'data-tb-label': label,
        'data-tb-role': role,
        'data-tb-hint': hint,
        'data-tb-selected': selectedId === id ? 'true' : undefined,
        onMouseEnter: () => {
          if (config.enabled && config.exploreByHover) {
            setSelectedId(id);
            announce(label, {role, hint, earcon: 'focus'});
          }
        },
        onFocus: () => {
          if (config.enabled) {
            setSelectedId(id);
            announce(label, {role, hint, earcon: 'focus'});
          }
        },
        onClick: () => {
          if (config.enabled && config.doubleTapToActivate && selectedId !== id) {
            setSelectedId(id);
            announce(label, {
              role,
              hint: 'Selected. Tap again to activate',
              force: true,
              earcon: 'focus',
            });
            return;
          }
          if (config.enabled) {
            playEarcon('activate', config.earconsEnabled);
          }
          onActivate();
        },
      };
    },
    [
      announce,
      config.doubleTapToActivate,
      config.earconsEnabled,
      config.enabled,
      config.exploreByHover,
      selectedId,
    ],
  );

  return {
    config,
    updateConfig,
    toggleTalkBack,
    announce,
    lastAnnouncement,
    selectedId,
    moveFocus,
    bindControl,
  };
}
