import {useCallback, useEffect, useRef, useState} from 'react';
import {SpeechSettings} from '../types/speech';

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

  // Audio playback & MediaRecorder fallback refs
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakDelayTimerRef = useRef<number | null>(null);
  const autoplayUnlockCleanupRef = useRef<(() => void) | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaMaxTimerRef = useRef<number | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const waveIntervalRef = useRef<number | null>(null);

  const ttsSupported =
    typeof window !== 'undefined' &&
    ('speechSynthesis' in window || typeof Audio !== 'undefined');
  const sttSupported =
    getSpeechRecognitionCtor() !== null ||
    (typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia));

  // Load browser speech synthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices([...list].sort((a, b) => a.lang.localeCompare(b.lang)));
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, []);

  const stopWaveAnimation = useCallback(() => {
    if (waveIntervalRef.current !== null) {
      window.clearInterval(waveIntervalRef.current);
      waveIntervalRef.current = null;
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

  const cleanupAudioElement = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.onplay = null;
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.src = '';
      activeAudioRef.current = null;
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
  }, [cleanupAudioElement, clearAutoplayUnlock]);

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

      // Strictly rank Indian voices first (including Indian English en-IN, never preferring US English when Indian voice exists)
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
          // For English: ALWAYS prioritize Indian English (en-IN / Indian voice names) over US/UK English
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
        if (vName.includes('female') || vName.includes('neerja') || vName.includes('veena') || vName.includes('swara') || vName.includes('aarohi') || vName.includes('heera')) {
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
        };
        utterance.onboundary = (event) => {
          if (speakSessionIdRef.current !== sessionId) return;
          if (typeof event.charIndex === 'number') {
            setActiveCharIndex(event.charIndex);
          }
        };
        utterance.onend = () => {
          if (speakSessionIdRef.current !== sessionId) return;
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
          options.onEnd?.();
        };
        utterance.onerror = (ev) => {
          if (speakSessionIdRef.current !== sessionId) return;
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
          // If autoplay was blocked on initial mount, stay calmly idle so user can tap Speak/Replay
          const blocked = ev?.error === 'not-allowed' || ev?.error === 'canceled' || ev?.error === 'interrupted';
          if (!blocked && !options.autoStart) {
            options.onEnd?.();
          }
        };

        try {
          window.speechSynthesis.resume();
          window.speechSynthesis.speak(utterance);
        } catch {
          activeUtteranceRef.current = null;
          setIsLoadingSpeech(false);
          setIsSpeaking(false);
        }
      };

      // Avoid Chrome silent-drop race when cancel() and speak() happen on the same tick
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        speakDelayTimerRef.current = window.setTimeout(startUtterance, 50);
      } else {
        startUtterance();
      }
    },
    [settings],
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
      const binary = atob(audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], {type: mimeType || 'audio/wav'});
      const url = URL.createObjectURL(blob);
      activeAudioUrlRef.current = url;

      const audio = new Audio(url);
      audio.volume = Math.min(1, Math.max(0, options.volume ?? settings.volume));
      activeAudioRef.current = audio;

      audio.onplay = () => {
        if (speakSessionIdRef.current !== sessionId) return;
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
        cleanupAudioElement();
        setIsLoadingSpeech(false);
        speakWithBrowserFallback(cleaned, options, sessionId);
      };

      try {
        await audio.play();
      } catch (playErr) {
        if (speakSessionIdRef.current !== sessionId) return;
        setIsLoadingSpeech(false);
        setIsSpeaking(false);
        // If browser autoplay policy blocked unmuted audio before first user interaction,
        // keep the buffered audio element warm and play it automatically on the very first gesture.
        if (
          options.autoStart &&
          playErr instanceof DOMException &&
          playErr.name === 'NotAllowedError'
        ) {
          clearAutoplayUnlock();
          const onFirstInteraction = () => {
            clearAutoplayUnlock();
            if (speakSessionIdRef.current !== sessionId || activeAudioRef.current !== audio) {
              return;
            }
            audio.play().catch(() => {
              if (speakSessionIdRef.current !== sessionId) return;
              cleanupAudioElement();
              speakWithBrowserFallback(cleaned, {...options, autoStart: false}, sessionId);
            });
          };
          window.addEventListener('click', onFirstInteraction, {once: true});
          window.addEventListener('touchend', onFirstInteraction, {once: true});
          window.addEventListener('keydown', onFirstInteraction, {once: true});
          autoplayUnlockCleanupRef.current = () => {
            window.removeEventListener('click', onFirstInteraction);
            window.removeEventListener('touchend', onFirstInteraction);
            window.removeEventListener('keydown', onFirstInteraction);
          };
          return;
        }
        cleanupAudioElement();
        speakWithBrowserFallback(cleaned, options, sessionId);
      }
    },
    [cleanupAudioElement, clearAutoplayUnlock, settings.volume, speakWithBrowserFallback],
  );

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      stopSpeaking();
      const sessionId = speakSessionIdRef.current;
      setSpeakingText(cleaned);

      const targetLangCode = (options.languageCode || settings.languageCode || 'en-IN').replace(/_/g, '-');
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
          setIsLoadingSpeech(false);
          speakWithBrowserFallback(cleaned, options, sessionId);
        });
    },
    [playBase64Audio, settings.languageCode, speakWithBrowserFallback, stopSpeaking],
  );

  const pauseSpeaking = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      setIsPaused(true);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isSpeaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [isSpeaking]);

  const resumeSpeaking = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.play().catch(() => {});
      setIsPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, [isPaused]);

  const clearMediaMaxTimer = useCallback(() => {
    if (mediaMaxTimerRef.current !== null) {
      window.clearTimeout(mediaMaxTimerRef.current);
      mediaMaxTimerRef.current = null;
    }
  }, []);

  const stopMediaRecorder = useCallback(() => {
    clearMediaMaxTimer();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, [clearMediaMaxTimer]);

  const stopListening = useCallback(() => {
    listenSessionIdRef.current += 1;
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
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopWaveAnimation();
    setIsListening(false);
    setInterimTranscript('');
  }, [clearMediaMaxTimer, stopWaveAnimation]);

  // Fallback recording using MediaRecorder + /api/transcribe when Web SpeechRecognition is unavailable
  const startServerTranscriptionCapture = useCallback(
    async (
      opts: {
        languageName: string;
        silentOnNoSpeech?: boolean;
        onFinalResult?: (transcript: string) => void;
      },
      sessionId: number,
    ) => {
      if (listenSessionIdRef.current !== sessionId) return;
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!opts.silentOnNoSpeech) {
          setRecognitionError(
            'Microphone is unavailable in this browser. You can type your answer below.',
          );
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        if (listenSessionIdRef.current !== sessionId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;
        recordedChunksRef.current = [];

        const mimeType =
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
              ? 'audio/mp4'
              : '';

        const recorder = mimeType ? new MediaRecorder(stream, {mimeType}) : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          clearMediaMaxTimer();
          stopWaveAnimation();
          setIsListening(false);
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => t.stop());
            mediaStreamRef.current = null;
          }
          mediaRecorderRef.current = null;

          const blob = new Blob(recordedChunksRef.current, {type: mimeType || 'audio/webm'});
          if (blob.size < 400) return;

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

            const resp = await fetch('/api/transcribe', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: mimeType || 'audio/webm',
                languageName: opts.languageName,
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
              setRecognitionError('No speech heard. Tap Speak and talk clearly.');
            }
          } catch (err) {
            setRecognitionError(
              err instanceof Error ? err.message : 'Unable to transcribe audio.',
            );
          } finally {
            setIsTranscribing(false);
          }
        };

        recorder.start();
        setIsListening(true);
        startWaveAnimation();

        // Auto-stop fallback recorder after 25s so it never hangs open indefinitely
        clearMediaMaxTimer();
        mediaMaxTimerRef.current = window.setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try {
              mediaRecorderRef.current.stop();
            } catch {
              // ignore
            }
          }
        }, 25_000);
      } catch {
        if (!opts.silentOnNoSpeech) {
          setRecognitionError(
            'Microphone permission was denied. Allow mic access in your browser bar or type below.',
          );
        }
        setIsListening(false);
      }
    },
    [clearMediaMaxTimer, startWaveAnimation, stopWaveAnimation],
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
      if (!Ctor) {
        if (opts.silentOnNoSpeech) {
          // Do not force a manual MediaRecorder prompt during background auto-listen; wait for mic tap
          return;
        }
        void startServerTranscriptionCapture(
          {
            languageName: opts.languageName || opts.languageCode,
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

      recognition.onstart = () => {
        if (listenSessionIdRef.current !== sessionId) return;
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

        // Clear recognition listeners before deciding next action so onend cannot race with fallback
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

        if (event.error === 'not-allowed' || event.error === 'audio-capture') {
          if (!opts.silentOnNoSpeech) {
            setRecognitionError(
              'Microphone access was blocked or unavailable. Allow microphone permission in your browser bar or type below.',
            );
          }
        } else if (event.error === 'no-speech') {
          // During hands-free auto-listen, calmly return to "Tap mic to speak" instead of flashing a red alert
          if (!opts.silentOnNoSpeech) {
            setRecognitionError('No speech detected. Tap the mic and talk clearly.');
          }
        } else if (event.error === 'network' || event.error === 'service-not-allowed') {
          if (!opts.silentOnNoSpeech) {
            // Bump session id for clean ownership of MediaRecorder fallback
            listenSessionIdRef.current += 1;
            const fallbackSessionId = listenSessionIdRef.current;
            void startServerTranscriptionCapture(
              {
                languageName: opts.languageName || opts.languageCode,
                silentOnNoSpeech: false,
                onFinalResult: opts.onFinalResult,
              },
              fallbackSessionId,
            );
          }
        } else if (event.error !== 'aborted') {
          if (!opts.silentOnNoSpeech) {
            setRecognitionError(
              `Voice recognition paused (${event.error}). Tap the mic to try again or type below.`,
            );
          }
        }
      };

      recognition.onend = () => {
        if (listenSessionIdRef.current !== sessionId) return;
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
      try {
        recognition.start();
      } catch {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognitionRef.current = null;
        if (!opts.silentOnNoSpeech) {
          listenSessionIdRef.current += 1;
          void startServerTranscriptionCapture(
            {
              languageName: opts.languageName || opts.languageCode,
              silentOnNoSpeech: false,
              onFinalResult: opts.onFinalResult,
            },
            listenSessionIdRef.current,
          );
        }
      }
    },
    [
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
      stopWaveAnimation();
      stopMediaRecorder();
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
  }, [stopMediaRecorder, stopSpeaking, stopWaveAnimation]);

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
    setFinalTranscript,
    recognitionError,
    clearRecognitionError,
    audioLevels,
    speak,
    stopSpeaking,
    pauseSpeaking,
    resumeSpeaking,
    startListening,
    stopListening,
    clearTranscript,
  };
}
