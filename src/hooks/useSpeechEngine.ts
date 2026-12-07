import {useCallback, useEffect, useRef, useState} from 'react';
import {SpeechSettings} from '../types/speech';
import {
  encodePcmToWavBlob,
  getAudioContextCtor,
  shouldPreferNativeSpeechRecognition,
  SILENT_WAV_DATA_URI,
} from '../utils/mediaCompat';
import {FRIENDLY_ERRORS, reportClientError} from '../utils/errorReporter';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function getLegacyGetUserMedia():
  | ((constraints: MediaStreamConstraints) => Promise<MediaStream>)
  | null {
  if (typeof navigator === 'undefined') return null;
  if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
    return (constraints) => navigator.mediaDevices.getUserMedia(constraints);
  }
  const nav = navigator as unknown as {
    getUserMedia?: (
      c: MediaStreamConstraints,
      ok: (s: MediaStream) => void,
      err: (e: unknown) => void,
    ) => void;
    webkitGetUserMedia?: (
      c: MediaStreamConstraints,
      ok: (s: MediaStream) => void,
      err: (e: unknown) => void,
    ) => void;
    mozGetUserMedia?: (
      c: MediaStreamConstraints,
      ok: (s: MediaStream) => void,
      err: (e: unknown) => void,
    ) => void;
  };
  const legacy = nav.getUserMedia || nav.webkitGetUserMedia || nav.mozGetUserMedia;
  if (!legacy) return null;
  return (constraints) =>
    new Promise<MediaStream>((resolve, reject) => {
      legacy.call(navigator, constraints, resolve, reject);
    });
}

export interface SpeakOptions {
  languageCode?: string;
  languageName?: string;
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  isSystemAnnouncement?: boolean;
  /** When true (e.g. automatic intro on screen load), autoplay restrictions fail quietly instead of showing errors. */
  autoStart?: boolean;
  onEnd?: () => void;
}

export interface ListenOptions {
  languageCode: string;
  languageName?: string;
  continuous?: boolean;
  /** When true (e.g. hands-free auto-listen after teacher speaks), no-speech or gesture blocks idle quietly instead of showing an error alert. */
  silentOnNoSpeech?: boolean;
  onFinalResult?: (transcript: string) => void;
}

export function useSpeechEngine(settings: SpeechSettings) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingSpeech, setIsLoadingSpeech] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeCharIndex, setActiveCharIndex] = useState<number>(-1);
  const [speakingText, setSpeakingText] = useState<string>('');

  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(20).fill(0.14));

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const latestInterimRef = useRef<string>('');
  const gotFinalRef = useRef<boolean>(false);
  const activeCallbackRef = useRef<((text: string) => void) | null>(null);
  const listenSessionIdRef = useRef<number>(0);
  const speakSessionIdRef = useRef<number>(0);
  const nativeSttDegradedRef = useRef<boolean>(false);
  const sttStartWatchdogRef = useRef<number | null>(null);

  // Persistent reusable <audio> element (critical for Safari & iOS Chrome async TTS playback)
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const activeAudioPlayingRef = useRef<boolean>(false);
  const activeAudioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakDelayTimerRef = useRef<number | null>(null);
  const synthKeepAliveRef = useRef<number | null>(null);
  const autoplayUnlockCleanupRef = useRef<(() => void) | null>(null);

  // Universal microphone recorder refs (MediaRecorder + Web Audio PCM fallback + VAD)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaMaxTimerRef = useRef<number | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const waveIntervalRef = useRef<number | null>(null);
  const vadCtxRef = useRef<AudioContext | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const pcmStopFnRef = useRef<(() => void) | null>(null);
  const discardRecordingRef = useRef<boolean>(false);

  const ttsSupported =
    typeof window !== 'undefined' &&
    ('speechSynthesis' in window || typeof Audio !== 'undefined');
  const sttSupported = getSpeechRecognitionCtor() !== null || getLegacyGetUserMedia() !== null;

  const getPersistentAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!persistentAudioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      persistentAudioRef.current = audio;
    }
    return persistentAudioRef.current;
  }, []);

  /**
   * Synchronously unlocks the shared HTMLAudioElement on the user's first touch/click/keypress.
   * Once unlocked on Safari / iOS WebKit, reusing this same element allows all async TTS clips
   * (fetched from /api/tts) to play without triggering NotAllowedError.
   */
  const primeAudioOnGesture = useCallback(() => {
    if (audioUnlockedRef.current || activeAudioPlayingRef.current) return;
    const audio = getPersistentAudio();
    if (!audio) return;
    try {
      const prevVolume = audio.volume;
      audio.volume = 0;
      audio.src = SILENT_WAV_DATA_URI;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            audioUnlockedRef.current = true;
            if (!activeAudioPlayingRef.current) {
              audio.pause();
              audio.volume = prevVolume;
            }
          })
          .catch(() => {
            if (!activeAudioPlayingRef.current) {
              audio.volume = prevVolume;
            }
          });
      } else {
        audioUnlockedRef.current = true;
        audio.volume = prevVolume;
      }
    } catch {
      // ignore unlock errors
    }
  }, [getPersistentAudio]);

  // Unlock persistent audio element on first user interaction anywhere in the app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onFirstGesture = () => {
      primeAudioOnGesture();
      if (audioUnlockedRef.current) {
        window.removeEventListener('pointerdown', onFirstGesture, true);
        window.removeEventListener('touchstart', onFirstGesture, true);
        window.removeEventListener('click', onFirstGesture, true);
        window.removeEventListener('keydown', onFirstGesture, true);
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, {capture: true, passive: true});
    window.addEventListener('touchstart', onFirstGesture, {capture: true, passive: true});
    window.addEventListener('click', onFirstGesture, {capture: true, passive: true});
    window.addEventListener('keydown', onFirstGesture, {capture: true, passive: true});
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('touchstart', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
  }, [primeAudioOnGesture]);

  // Load browser speech synthesis voices safely (supports Chrome, Firefox, Edge, Safari < 14.1+)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      try {
        const list = synth.getVoices();
        if (list.length > 0) {
          setVoices([...list].sort((a, b) => a.lang.localeCompare(b.lang)));
        }
      } catch {
        // ignore browser voice enumeration quirks
      }
    };
    loadVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
      return () => {
        synth.removeEventListener('voiceschanged', loadVoices);
      };
    }
    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = loadVoices;
    return () => {
      synth.onvoiceschanged = prevHandler ?? null;
    };
  }, []);

  const stopWaveAnimation = useCallback(() => {
    if (waveIntervalRef.current !== null) {
      window.clearInterval(waveIntervalRef.current);
      waveIntervalRef.current = null;
    }
    if (vadRafRef.current !== null) {
      window.cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    setAudioLevels(Array(20).fill(0.14));
  }, []);

  const startWaveAnimation = useCallback(() => {
    stopWaveAnimation();
    waveIntervalRef.current = window.setInterval(() => {
      setAudioLevels(
        Array.from({length: 20}, (_, idx) => {
          const centerWeight = 1 - Math.abs(idx - 9.5) / 11;
          return Math.max(0.16, Math.min(1, centerWeight * (0.35 + Math.random() * 0.65)));
        }),
      );
    }, 110);
  }, [stopWaveAnimation]);

  const clearSynthKeepAlive = useCallback(() => {
    if (synthKeepAliveRef.current !== null) {
      window.clearInterval(synthKeepAliveRef.current);
      synthKeepAliveRef.current = null;
    }
  }, []);

  const cleanupAudioElement = useCallback(() => {
    activeAudioPlayingRef.current = false;
    if (persistentAudioRef.current) {
      const audio = persistentAudioRef.current;
      audio.onplay = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore Safari currentTime reset quirk when unbuffered
      }
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
  }, []);

  const clearAutoplayUnlock = useCallback(() => {
    if (autoplayUnlockCleanupRef.current) {
      autoplayUnlockCleanupRef.current();
      autoplayUnlockCleanupRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakSessionIdRef.current += 1;
    clearAutoplayUnlock();
    clearSynthKeepAlive();
    if (speakDelayTimerRef.current !== null) {
      window.clearTimeout(speakDelayTimerRef.current);
      speakDelayTimerRef.current = null;
    }
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    cleanupAudioElement();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser cancel quirk
      }
    }
    activeUtteranceRef.current = null;
    setIsLoadingSpeech(false);
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveCharIndex(-1);
    setSpeakingText('');
  }, [cleanupAudioElement, clearAutoplayUnlock, clearSynthKeepAlive]);

  const speakWithBrowserFallback = useCallback(
    (cleaned: string, options: SpeakOptions, sessionId: number) => {
      if (speakSessionIdRef.current !== sessionId) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        if (!options.autoStart) {
          options.onEnd?.();
        }
        return;
      }

      const targetLang = (options.languageCode || settings.languageCode || 'en-IN').replace(/_/g, '-');
      const targetRate = options.rate ?? settings.rate;
      const targetPitch = options.pitch ?? settings.pitch;
      const targetVolume = options.volume ?? settings.volume;

      const availableVoices = window.speechSynthesis.getVoices();
      const targetNorm = targetLang.toLowerCase();
      const langPrefix = targetNorm.split('-')[0];

      // Strictly rank Indian voices first (including Indian English en-IN)
      const indianVoiceKeywords = [
        'india',
        'indian',
        'neerja',
        'heera',
        'veena',
        'rishi',
        'ravi',
        'prabhat',
        'swara',
        'madhur',
        'aarohi',
        'manohar',
        'pallavi',
        'valluvar',
        'shruti',
        'dhwani',
        'niranjan',
        'tanishaa',
        'bashkar',
        'sapna',
        'gagan',
        'sobhna',
        'midhun',
        'aditi',
        'kajal',
        'kalpana',
        'hemant',
        'हिन्दी',
        'मराठी',
        'தமிழ்',
        'తెలుగు',
        'বাংলা',
        'ગુજરાતી',
        'ಕನ್ನಡ',
        'മലയാളം',
      ];
      const devanagariCodes = new Set(['mr', 'hi', 'kok', 'mai', 'sa', 'ne', 'doi', 'brx', 'sd']);
      const easternIndoCodes = new Set(['bn', 'as', 'mni']);

      const scoreVoice = (v: SpeechSynthesisVoice): number => {
        const vLang = v.lang.replace(/_/g, '-').toLowerCase();
        const vPrefix = vLang.split('-')[0];
        const vName = v.name.toLowerCase();
        const isIndianRegion =
          vLang.endsWith('-in') || indianVoiceKeywords.some((kw) => vName.includes(kw));
        const isNaturalQuality =
          vName.includes('google') || vName.includes('natural') || vName.includes('neural');

        let score = 0;
        if (options.voiceURI && v.voiceURI === options.voiceURI) score += 2000;

        if (langPrefix === 'en') {
          if (vLang === 'en-in') score += 1200;
          else if (vPrefix === 'en' && isIndianRegion) score += 1000;
          else if (vPrefix === 'en') score += 150;
        } else {
          if (vLang === targetNorm) score += 1200;
          else if (vPrefix === langPrefix && isIndianRegion) score += 1050;
          else if (vPrefix === langPrefix) score += 750;
          else if (devanagariCodes.has(langPrefix) && (vLang === 'hi-in' || vLang === 'mr-in')) {
            score += 550;
          } else if (easternIndoCodes.has(langPrefix) && vLang === 'bn-in') {
            score += 550;
          } else if (vLang === 'hi-in') {
            score += 320;
          } else if (vLang === 'en-in' || (vPrefix === 'en' && isIndianRegion)) {
            score += 260;
          }
        }

        if (isIndianRegion) score += 120;
        if (isNaturalQuality) score += 60;
        if (
          vName.includes('female') ||
          vName.includes('neerja') ||
          vName.includes('veena') ||
          vName.includes('swara') ||
          vName.includes('aarohi') ||
          vName.includes('heera')
        ) {
          score += 25;
        }
        return score;
      };

      const matchedVoice =
        availableVoices.length > 0
          ? [...availableVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0]
          : undefined;

      const startUtterance = () => {
        if (speakSessionIdRef.current !== sessionId) return;
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang =
          matchedVoice && scoreVoice(matchedVoice) >= 260 ? matchedVoice.lang : targetLang;
        if (matchedVoice && scoreVoice(matchedVoice) >= 150) {
          utterance.voice = matchedVoice;
        }
        utterance.rate = Math.min(2, Math.max(0.5, targetRate));
        utterance.pitch = Math.min(2, Math.max(0.5, targetPitch));
        utterance.volume = Math.min(1, Math.max(0, targetVolume));

        activeUtteranceRef.current = utterance;

        utterance.onstart = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          setIsLoadingSpeech(false);
          setIsSpeaking(true);
          setIsPaused(false);
          // Work around Chrome Desktop's 15-second SpeechSynthesis freeze bug
          clearSynthKeepAlive();
          synthKeepAliveRef.current = window.setInterval(() => {
            if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
              try {
                window.speechSynthesis.resume();
              } catch {
                // ignore
              }
            }
          }, 8000);
        };
        utterance.onboundary = (event) => {
          if (speakSessionIdRef.current !== sessionId) return;
          if (typeof event.charIndex === 'number') {
            setActiveCharIndex(event.charIndex);
          }
        };
        utterance.onend = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          clearSynthKeepAlive();
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
          options.onEnd?.();
        };
        utterance.onerror = (ev) => {
          if (speakSessionIdRef.current !== sessionId) return;
          clearSynthKeepAlive();
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
          const blocked =
            ev?.error === 'not-allowed' || ev?.error === 'canceled' || ev?.error === 'interrupted';
          if (!blocked && !options.autoStart) {
            options.onEnd?.();
          }
        };

        try {
          window.speechSynthesis.resume();
          window.speechSynthesis.speak(utterance);
        } catch {
          clearSynthKeepAlive();
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
        }
      };

      // Avoid Chrome silent-drop race when cancel() and speak() happen on the same tick
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        speakDelayTimerRef.current = window.setTimeout(startUtterance, 60);
      } else {
        startUtterance();
      }
    },
    [clearSynthKeepAlive, settings],
  );

  const ttsCacheRef = useRef<Map<string, {audioBase64: string; mimeType: string}>>(new Map());

  const playBase64Audio = useCallback(
    async (
      audioBase64: string,
      mimeType: string,
      cleaned: string,
      options: SpeakOptions,
      sessionId: number,
    ) => {
      if (speakSessionIdRef.current !== sessionId) return;
      const audio = getPersistentAudio();
      if (!audio) {
        speakWithBrowserFallback(cleaned, options, sessionId);
        return;
      }

      const safeMime = mimeType || 'audio/wav';
      let srcUrl = '';
      try {
        const binary = atob(audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], {type: safeMime});
        if (activeAudioUrlRef.current) {
          URL.revokeObjectURL(activeAudioUrlRef.current);
          activeAudioUrlRef.current = null;
        }
        srcUrl = URL.createObjectURL(blob);
        activeAudioUrlRef.current = srcUrl;
      } catch {
        srcUrl = `data:${safeMime};base64,${audioBase64}`;
      }

      let retriedDataUri = false;
      const attachAndPlay = async (source: string) => {
        if (speakSessionIdRef.current !== sessionId) return;
        activeAudioPlayingRef.current = true;
        audio.volume = Math.min(1, Math.max(0, options.volume ?? settings.volume));
        audio.src = source;

        audio.onplay = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          audioUnlockedRef.current = true;
          setIsLoadingSpeech(false);
          setIsSpeaking(true);
          setIsPaused(false);
        };
        audio.onended = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          cleanupAudioElement();
          setIsSpeaking(false);
          setIsPaused(false);
          options.onEnd?.();
        };
        audio.onerror = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          // Some WebKit WebViews fail blob: WAV URLs; retry once with data: URI before speechSynthesis fallback
          if (!retriedDataUri && source.startsWith('blob:')) {
            retriedDataUri = true;
            void attachAndPlay(`data:${safeMime};base64,${audioBase64}`);
            return;
          }
          cleanupAudioElement();
          setIsLoadingSpeech(false);
          speakWithBrowserFallback(cleaned, options, sessionId);
        };

        try {
          audio.load();
          await audio.play();
        } catch (playErr) {
          if (speakSessionIdRef.current !== sessionId) return;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);

          const isNotAllowed =
            (playErr instanceof DOMException && playErr.name === 'NotAllowedError') ||
            (playErr instanceof Error &&
              /notallowed|user gesture|autoplay|play\(\) failed/i.test(playErr.message));

          if (isNotAllowed) {
            // Keep the audio loaded on the persistent element and play it on the very next tap/click
            activeAudioPlayingRef.current = false;
            clearAutoplayUnlock();
            const onFirstInteraction = () => {
              clearAutoplayUnlock();
              if (speakSessionIdRef.current !== sessionId) return;
              activeAudioPlayingRef.current = true;
              audio.play().catch(() => {
                if (speakSessionIdRef.current !== sessionId) return;
                cleanupAudioElement();
                speakWithBrowserFallback(cleaned, {...options, autoStart: false}, sessionId);
              });
            };
            window.addEventListener('pointerdown', onFirstInteraction, {once: true, capture: true});
            window.addEventListener('touchstart', onFirstInteraction, {once: true, capture: true});
            window.addEventListener('click', onFirstInteraction, {once: true, capture: true});
            window.addEventListener('keydown', onFirstInteraction, {once: true, capture: true});
            autoplayUnlockCleanupRef.current = () => {
              window.removeEventListener('pointerdown', onFirstInteraction, true);
              window.removeEventListener('touchstart', onFirstInteraction, true);
              window.removeEventListener('click', onFirstInteraction, true);
              window.removeEventListener('keydown', onFirstInteraction, true);
            };
            return;
          }

          if (!retriedDataUri && source.startsWith('blob:')) {
            retriedDataUri = true;
            await attachAndPlay(`data:${safeMime};base64,${audioBase64}`);
            return;
          }

          cleanupAudioElement();
          speakWithBrowserFallback(cleaned, options, sessionId);
        }
      };

      await attachAndPlay(srcUrl);
    },
    [
      cleanupAudioElement,
      clearAutoplayUnlock,
      getPersistentAudio,
      settings.volume,
      speakWithBrowserFallback,
    ],
  );

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      stopSpeaking();
      if (!options.autoStart) {
        // Synchronously unlock persistent <audio> inside this user gesture before async fetch
        primeAudioOnGesture();
      }

      const sessionId = speakSessionIdRef.current;
      setSpeakingText(cleaned);

      const targetLangCode = (options.languageCode || settings.languageCode || 'en-IN').replace(
        /_/g,
        '-',
      );
      const langKey = options.languageName || targetLangCode;
      const cacheKey = `v3-in::${targetLangCode}::${langKey}::${cleaned}`;
      const cached = ttsCacheRef.current.get(cacheKey);
      if (cached) {
        setIsLoadingSpeech(false);
        void playBase64Audio(cached.audioBase64, cached.mimeType, cleaned, options, sessionId);
        return;
      }

      setIsLoadingSpeech(true);

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      // Primary: natural server-side Gemini 3.8 TTS with authentic Indian English (en-IN) & regional Indian accents
      fetch('/api/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: cleaned,
          languageCode: targetLangCode,
          languageName: langKey,
        }),
        signal: controller.signal,
      })
        .then(async (resp) => {
          if (!resp.ok) {
            throw new Error(`TTS HTTP ${resp.status}`);
          }
          const data = (await resp.json()) as {audioBase64?: string; mimeType?: string};
          if (!data.audioBase64 || controller.signal.aborted || speakSessionIdRef.current !== sessionId) {
            return;
          }

          if (ttsCacheRef.current.size >= 40) {
            const oldest = ttsCacheRef.current.keys().next().value;
            if (oldest) ttsCacheRef.current.delete(oldest);
          }
          ttsCacheRef.current.set(cacheKey, {
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/wav',
          });

          await playBase64Audio(
            data.audioBase64,
            data.mimeType || 'audio/wav',
            cleaned,
            options,
            sessionId,
          );
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          if (speakSessionIdRef.current !== sessionId) return;
          reportClientError({
            source: 'useSpeechEngine.tts',
            error: err,
            extra: {languageCode: targetLangCode, languageName: langKey},
          });
          setIsLoadingSpeech(false);
          speakWithBrowserFallback(cleaned, options, sessionId);
        });
    },
    [playBase64Audio, primeAudioOnGesture, settings.languageCode, speakWithBrowserFallback, stopSpeaking],
  );

  const pauseSpeaking = useCallback(() => {
    if (persistentAudioRef.current && activeAudioPlayingRef.current) {
      persistentAudioRef.current.pause();
      setIsPaused(true);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isSpeaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isSpeaking]);

  const resumeSpeaking = useCallback(() => {
    if (persistentAudioRef.current && activeAudioPlayingRef.current) {
      persistentAudioRef.current.play().catch(() => {});
      setIsPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isPaused]);

  const clearSttWatchdog = useCallback(() => {
    if (sttStartWatchdogRef.current !== null) {
      window.clearTimeout(sttStartWatchdogRef.current);
      sttStartWatchdogRef.current = null;
    }
  }, []);

  const clearMediaMaxTimer = useCallback(() => {
    if (mediaMaxTimerRef.current !== null) {
      window.clearTimeout(mediaMaxTimerRef.current);
      mediaMaxTimerRef.current = null;
    }
  }, []);

  const teardownVadAndStream = useCallback(() => {
    if (vadRafRef.current !== null) {
      window.cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (vadCtxRef.current) {
      const ctx = vadCtxRef.current;
      vadCtxRef.current = null;
      ctx.close().catch(() => {});
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopMediaRecorder = useCallback(
    (discard = false) => {
      discardRecordingRef.current = discard;
      clearMediaMaxTimer();
      if (pcmStopFnRef.current) {
        const stopPcm = pcmStopFnRef.current;
        pcmStopFnRef.current = null;
        stopPcm();
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          teardownVadAndStream();
        }
      } else if (discard) {
        teardownVadAndStream();
      }
      mediaRecorderRef.current = null;
    },
    [clearMediaMaxTimer, teardownVadAndStream],
  );

  const stopListening = useCallback(() => {
    listenSessionIdRef.current += 1;
    clearSttWatchdog();
    clearMediaMaxTimer();
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop race
      }
    }
    // Stopping while recording delivers the student's spoken clip to /api/transcribe
    discardRecordingRef.current = false;
    if (pcmStopFnRef.current) {
      const stopPcm = pcmStopFnRef.current;
      pcmStopFnRef.current = null;
      stopPcm();
    } else if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        teardownVadAndStream();
      }
    }
    stopWaveAnimation();
    setIsListening(false);
    setInterimTranscript('');
  }, [clearMediaMaxTimer, clearSttWatchdog, stopWaveAnimation, teardownVadAndStream]);

  const submitRecordedBlob = useCallback(
    async (
      blob: Blob,
      cleanMime: string,
      opts: {
        languageName: string;
        languageCode?: string;
        silentOnNoSpeech?: boolean;
        onFinalResult?: (transcript: string) => void;
      },
    ) => {
      if (discardRecordingRef.current || blob.size < 400) return;

      setIsTranscribing(true);
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            resolve(res.split(',')[1] || '');
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (!base64) return;

        const resp = await fetch('/api/transcribe', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            audioBase64: base64,
            mimeType: cleanMime,
            languageName: opts.languageName,
            languageCode: opts.languageCode || '',
          }),
        });
        const data = (await resp.json()) as {transcript?: string; error?: string};
        if (!resp.ok) {
          throw new Error(data.error || 'Could not transcribe audio.');
        }
        const spoken = (data.transcript || '').trim();
        if (spoken) {
          setFinalTranscript(spoken);
          opts.onFinalResult?.(spoken);
        } else if (!opts.silentOnNoSpeech) {
          setRecognitionError('No speech heard. Tap the mic and talk clearly.');
        }
      } catch (err) {
        reportClientError({
          source: 'useSpeechEngine.transcribe',
          error: err,
          extra: {
            mimeType: cleanMime,
            languageName: opts.languageName,
            languageCode: opts.languageCode,
          },
        });
        setRecognitionError(FRIENDLY_ERRORS.voiceTranscribe);
      } finally {
        setIsTranscribing(false);
      }
    },
    [],
  );

  // Universal microphone capture (MediaRecorder + Web Audio PCM WAV fallback + automatic silence VAD)
  // Works across Safari (iOS/macOS), Chrome (Desktop/Android/iOS), Firefox, Edge, Brave, and WebViews.
  const startServerTranscriptionCapture = useCallback(
    async (
      opts: {
        languageName: string;
        languageCode?: string;
        silentOnNoSpeech?: boolean;
        onFinalResult?: (transcript: string) => void;
      },
      sessionId: number,
    ) => {
      if (listenSessionIdRef.current !== sessionId) return;
      const getUserMedia = getLegacyGetUserMedia();
      if (!getUserMedia) {
        if (!opts.silentOnNoSpeech) {
          setRecognitionError(
            'Microphone is unavailable in this browser. You can type your answer below.',
          );
        }
        return;
      }

      try {
        const stream = await getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (listenSessionIdRef.current !== sessionId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;
        recordedChunksRef.current = [];
        discardRecordingRef.current = false;

        let activeStopTrigger: () => void = () => {};

        // Attach real-time Voice Activity Detection (VAD) + live audio waveform via Web Audio API
        const startVadMonitor = (onAutoSilenceStop: () => void) => {
          const AudioCtx = getAudioContextCtor();
          if (!AudioCtx) {
            startWaveAnimation();
            return;
          }
          try {
            const ctx = new AudioCtx();
            vadCtxRef.current = ctx;
            if (ctx.state === 'suspended') {
              ctx.resume().catch(() => {});
            }
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            source.connect(analyser);

            const dataArr = new Uint8Array(analyser.fftSize);
            const startedAt = Date.now();
            let speechDetected = false;
            let speechFrames = 0;
            let lastLoudAt = startedAt;
            let lastUiUpdate = 0;

            const tick = () => {
              if (vadCtxRef.current !== ctx) return;
              analyser.getByteTimeDomainData(dataArr);
              let sumSq = 0;
              for (let i = 0; i < dataArr.length; i++) {
                const norm = (dataArr[i] - 128) / 128;
                sumSq += norm * norm;
              }
              const rms = Math.sqrt(sumSq / dataArr.length);
              const now = Date.now();

              if (rms > 0.024) {
                speechFrames += 1;
                if (speechFrames >= 4) {
                  speechDetected = true;
                }
                lastLoudAt = now;
              }

              // Update visual equalizer smoothly at ~12fps from real microphone input
              if (now - lastUiUpdate > 85) {
                lastUiUpdate = now;
                const boost = Math.min(1, rms * 8.5);
                setAudioLevels(
                  Array.from({length: 20}, (_, idx) => {
                    const centerWeight = 1 - Math.abs(idx - 9.5) / 11;
                    const jitter = 0.72 + Math.random() * 0.45;
                    return Math.max(0.16, Math.min(1, (0.16 + boost * 0.84) * centerWeight * jitter));
                  }),
                );
              }

              // Auto-stop ~1.7s after user finishes speaking (just like native hands-free STT)
              if (speechDetected && now - lastLoudAt > 1700 && now - startedAt > 1200) {
                onAutoSilenceStop();
                return;
              }
              // If complete silence for 7.5s, calmly stop so mic doesn't stay open forever
              if (!speechDetected && now - startedAt > 7500) {
                onAutoSilenceStop();
                return;
              }

              vadRafRef.current = window.requestAnimationFrame(tick);
            };
            vadRafRef.current = window.requestAnimationFrame(tick);
          } catch {
            startWaveAnimation();
          }
        };

        // Tier 1: Try standard MediaRecorder (Safari 14.1+, Chrome, Firefox, Edge)
        let startedWithMediaRecorder = false;
        if (typeof MediaRecorder !== 'undefined') {
          try {
            const candidateMimes = [
              'audio/webm;codecs=opus',
              'audio/webm',
              'audio/mp4',
              'audio/ogg;codecs=opus',
              'audio/ogg',
            ];
            const chosenMime =
              typeof MediaRecorder.isTypeSupported === 'function'
                ? candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''
                : '';

            const recorder = chosenMime
              ? new MediaRecorder(stream, {mimeType: chosenMime})
              : new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;

            recorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
            };

            recorder.onstop = async () => {
              clearMediaMaxTimer();
              stopWaveAnimation();
              teardownVadAndStream();
              setIsListening(false);
              mediaRecorderRef.current = null;

              const actualMimeRaw = recorder.mimeType || chosenMime || 'audio/mp4';
              const cleanMime = actualMimeRaw.split(';')[0].trim() || 'audio/webm';
              const blob = new Blob(recordedChunksRef.current, {type: actualMimeRaw || cleanMime});
              await submitRecordedBlob(blob, cleanMime, opts);
            };

            // Use 250ms timeslice so Safari & mobile Chrome always flush audio chunks reliably
            recorder.start(250);
            startedWithMediaRecorder = true;
            activeStopTrigger = () => {
              if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                try {
                  mediaRecorderRef.current.stop();
                } catch {
                  teardownVadAndStream();
                }
              }
            };
          } catch {
            mediaRecorderRef.current = null;
            startedWithMediaRecorder = false;
          }
        }

        // Tier 2: Pure Web Audio PCM-to-WAV recorder fallback (for older Safari / WebViews without MediaRecorder)
        if (!startedWithMediaRecorder) {
          const AudioCtx = getAudioContextCtor();
          if (!AudioCtx) {
            teardownVadAndStream();
            if (!opts.silentOnNoSpeech) {
              setRecognitionError(
                'Voice recording is unavailable in this browser. You can type your answer below.',
              );
            }
            return;
          }
          const pcmCtx = new AudioCtx();
          if (pcmCtx.state === 'suspended') {
            await pcmCtx.resume().catch(() => {});
          }
          const source = pcmCtx.createMediaStreamSource(stream);
          const processor = pcmCtx.createScriptProcessor(4096, 1, 1);
          const pcmChunks: Float32Array[] = [];
          const sampleRate = pcmCtx.sampleRate || 44100;
          let stopped = false;

          processor.onaudioprocess = (ev) => {
            if (stopped) return;
            const channel = ev.inputBuffer.getChannelData(0);
            pcmChunks.push(new Float32Array(channel));
          };

          source.connect(processor);
          processor.connect(pcmCtx.destination);

          const finishPcm = () => {
            if (stopped) return;
            stopped = true;
            pcmStopFnRef.current = null;
            clearMediaMaxTimer();
            stopWaveAnimation();
            try {
              processor.disconnect();
              source.disconnect();
              pcmCtx.close().catch(() => {});
            } catch {
              // ignore
            }
            teardownVadAndStream();
            setIsListening(false);

            if (!discardRecordingRef.current && pcmChunks.length > 0) {
              const wavBlob = encodePcmToWavBlob(pcmChunks, sampleRate);
              void submitRecordedBlob(wavBlob, 'audio/wav', opts);
            }
          };

          pcmStopFnRef.current = finishPcm;
          activeStopTrigger = finishPcm;
        }

        setIsListening(true);
        startVadMonitor(activeStopTrigger);

        // Safety cap: stop automatically after 20s so mic never stays open indefinitely
        clearMediaMaxTimer();
        mediaMaxTimerRef.current = window.setTimeout(() => {
          activeStopTrigger();
        }, 20_000);
      } catch (err) {
        teardownVadAndStream();
        reportClientError({
          source: 'useSpeechEngine.getUserMedia',
          error: err,
          extra: {languageName: opts.languageName, languageCode: opts.languageCode},
        });
        if (!opts.silentOnNoSpeech) {
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setRecognitionError(FRIENDLY_ERRORS.micUnavailable);
          } else {
            setRecognitionError(FRIENDLY_ERRORS.micPermission);
          }
        }
        setIsListening(false);
      }
    },
    [
      clearMediaMaxTimer,
      startWaveAnimation,
      stopWaveAnimation,
      submitRecordedBlob,
      teardownVadAndStream,
    ],
  );

  const startListening = useCallback(
    (opts: ListenOptions) => {
      stopSpeaking();
      stopListening();
      const sessionId = listenSessionIdRef.current;

      setRecognitionError(null);
      setInterimTranscript('');
      latestInterimRef.current = '';
      gotFinalRef.current = false;
      activeCallbackRef.current = opts.onFinalResult || null;

      const Ctor = getSpeechRecognitionCtor();
      const useNativeStt =
        Ctor !== null &&
        !nativeSttDegradedRef.current &&
        shouldPreferNativeSpeechRecognition(opts.languageCode);

      if (!useNativeStt) {
        if (opts.silentOnNoSpeech) {
          // On Safari/Firefox/universal recorder, wait for user mic tap instead of opening mic unprompted
          return;
        }
        void startServerTranscriptionCapture(
          {
            languageName: opts.languageName || opts.languageCode,
            languageCode: opts.languageCode,
            silentOnNoSpeech: opts.silentOnNoSpeech,
            onFinalResult: opts.onFinalResult,
          },
          sessionId,
        );
        return;
      }

      const recognition = new Ctor();
      recognition.lang = opts.languageCode;
      recognition.continuous = opts.continuous ?? false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let startedAt = 0;
      let didStart = false;

      const triggerServerFallback = () => {
        nativeSttDegradedRef.current = true;
        clearSttWatchdog();
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        stopWaveAnimation();
        setIsListening(false);
        setInterimTranscript('');
        if (!opts.silentOnNoSpeech) {
          listenSessionIdRef.current += 1;
          const fallbackSessionId = listenSessionIdRef.current;
          void startServerTranscriptionCapture(
            {
              languageName: opts.languageName || opts.languageCode,
              languageCode: opts.languageCode,
              silentOnNoSpeech: false,
              onFinalResult: opts.onFinalResult,
            },
            fallbackSessionId,
          );
        }
      };

      recognition.onstart = () => {
        if (listenSessionIdRef.current !== sessionId) return;
        didStart = true;
        startedAt = Date.now();
        clearSttWatchdog();
        setIsListening(true);
        startWaveAnimation();
      };

      recognition.onresult = (event) => {
        if (listenSessionIdRef.current !== sessionId) return;
        let interim = '';
        let finalizedChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalizedChunk += text;
          } else {
            interim += text;
          }
        }

        latestInterimRef.current = interim.trim();
        setInterimTranscript(interim);

        if (finalizedChunk.trim()) {
          gotFinalRef.current = true;
          latestInterimRef.current = '';
          setFinalTranscript(finalizedChunk.trim());
          activeCallbackRef.current?.(finalizedChunk.trim());
        }
      };

      recognition.onerror = (event) => {
        if (listenSessionIdRef.current !== sessionId) return;
        clearSttWatchdog();

        if (
          event.error === 'network' ||
          event.error === 'service-not-allowed' ||
          event.error === 'language-not-supported' ||
          event.error === 'audio-capture' ||
          (event.error === 'aborted' && !gotFinalRef.current && (!didStart || Date.now() - startedAt < 1200))
        ) {
          triggerServerFallback();
          return;
        }

        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }

        stopWaveAnimation();
        setIsListening(false);
        setInterimTranscript('');

        if (event.error === 'not-allowed') {
          if (!opts.silentOnNoSpeech) {
            setRecognitionError(
              'Microphone access was blocked or unavailable. Allow microphone permission in your browser bar or type below.',
            );
          }
        } else if (event.error === 'no-speech') {
          if (!opts.silentOnNoSpeech) {
            setRecognitionError('No speech detected. Tap the mic and talk clearly.');
          }
        } else if (event.error !== 'aborted') {
          triggerServerFallback();
        }
      };

      recognition.onend = () => {
        if (listenSessionIdRef.current !== sessionId) return;
        clearSttWatchdog();
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        stopWaveAnimation();
        setIsListening(false);
        setInterimTranscript('');

        // If user stopped speaking while we only had an interim transcript, deliver it so speech isn't lost
        if (!gotFinalRef.current && latestInterimRef.current) {
          const captured = latestInterimRef.current;
          latestInterimRef.current = '';
          setFinalTranscript(captured);
          activeCallbackRef.current?.(captured);
        }
      };

      recognitionRef.current = recognition;

      // Watchdog: if Chrome/Brave hangs on start() without firing onstart within 2.5s, switch to universal recorder
      clearSttWatchdog();
      sttStartWatchdogRef.current = window.setTimeout(() => {
        if (listenSessionIdRef.current === sessionId && !didStart) {
          triggerServerFallback();
        }
      }, 2500);

      try {
        recognition.start();
      } catch {
        triggerServerFallback();
      }
    },
    [
      clearSttWatchdog,
      startServerTranscriptionCapture,
      startWaveAnimation,
      stopListening,
      stopSpeaking,
      stopWaveAnimation,
    ],
  );

  const clearRecognitionError = useCallback(() => {
    setRecognitionError(null);
  }, []);

  const clearTranscript = useCallback(() => {
    setFinalTranscript('');
    setInterimTranscript('');
    setRecognitionError(null);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      clearSttWatchdog();
      stopWaveAnimation();
      stopMediaRecorder(true);
      if (recognitionRef.current) {
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [clearSttWatchdog, stopMediaRecorder, stopSpeaking, stopWaveAnimation]);

  return {
    ttsSupported,
    sttSupported,
    voices,
    isSpeaking,
    isLoadingSpeech,
    isPaused,
    activeCharIndex,
    speakingText,
    isListening,
    isTranscribing,
    interimTranscript,
    finalTranscript,
    recognitionError,
    audioLevels,
    speak,
    stopSpeaking,
    pauseSpeaking,
    resumeSpeaking,
    startListening,
    stopListening,
    clearRecognitionError,
    clearTranscript,
  };
}
