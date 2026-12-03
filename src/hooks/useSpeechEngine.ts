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
  onEnd?: () => void;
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

  // Audio playback & MediaRecorder fallback refs
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakDelayTimerRef = useRef<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const waveIntervalRef = useRef<number | null>(null);

  const ttsSupported = typeof window !== 'undefined' && ('speechSynthesis' in window || typeof Audio !== 'undefined');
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

  const stopSpeaking = useCallback(() => {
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
      window.speechSynthesis.cancel();
    }
    activeUtteranceRef.current = null;
    setIsLoadingSpeech(false);
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveCharIndex(-1);
    setSpeakingText('');
  }, [cleanupAudioElement]);

  const speakWithBrowserFallback = useCallback(
    (cleaned: string, options: SpeakOptions) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsSpeaking(false);
        return;
      }

      const targetLang = options.languageCode || settings.languageCode;
      const targetRate = options.rate ?? settings.rate;
      const targetPitch = options.pitch ?? settings.pitch;
      const targetVolume = options.volume ?? settings.volume;

      const availableVoices = window.speechSynthesis.getVoices();
      const langPrefix = targetLang.split('-')[0].toLowerCase();

      // Devanagari fallback: if mr-IN voice is missing on OS, hi-IN reads Marathi Devanagari cleanly!
      const matchedVoice =
        (options.voiceURI && availableVoices.find((v) => v.voiceURI === options.voiceURI)) ||
        availableVoices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        availableVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
        (langPrefix === 'mr'
          ? availableVoices.find((v) => v.lang.toLowerCase().startsWith('hi'))
          : undefined) ||
        availableVoices.find((v) => v.lang.toLowerCase() === 'en-in') ||
        availableVoices[0];

      const startUtterance = () => {
        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = matchedVoice ? matchedVoice.lang : targetLang;
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.rate = Math.min(2, Math.max(0.5, targetRate));
        utterance.pitch = Math.min(2, Math.max(0.5, targetPitch));
        utterance.volume = Math.min(1, Math.max(0, targetVolume));

        activeUtteranceRef.current = utterance;

        utterance.onstart = () => {
          setIsSpeaking(true);
          setIsPaused(false);
        };
        utterance.onboundary = (event) => {
          if (typeof event.charIndex === 'number') {
            setActiveCharIndex(event.charIndex);
          }
        };
        utterance.onend = () => {
          activeUtteranceRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
          options.onEnd?.();
        };
        utterance.onerror = () => {
          activeUtteranceRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
        };

        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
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

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      stopSpeaking();
      setSpeakingText(cleaned);
      setIsLoadingSpeech(true);

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      // Primary: natural server-side Gemini 3.8 TTS (handles Marathi, Hindi, and all Indian languages reliably!)
      fetch('/api/tts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: cleaned,
          languageName: options.languageName || options.languageCode || settings.languageCode,
        }),
        signal: controller.signal,
      })
        .then(async (resp) => {
          if (!resp.ok) {
            throw new Error(`TTS HTTP ${resp.status}`);
          }
          const data = (await resp.json()) as {audioBase64?: string; mimeType?: string};
          if (!data.audioBase64 || controller.signal.aborted) {
            throw new Error('Missing audio payload');
          }

          const binary = atob(data.audioBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], {type: data.mimeType || 'audio/wav'});
          const url = URL.createObjectURL(blob);
          activeAudioUrlRef.current = url;

          const audio = new Audio(url);
          audio.volume = Math.min(1, Math.max(0, options.volume ?? settings.volume));
          activeAudioRef.current = audio;

          audio.onplay = () => {
            setIsLoadingSpeech(false);
            setIsSpeaking(true);
            setIsPaused(false);
          };
          audio.onended = () => {
            cleanupAudioElement();
            setIsSpeaking(false);
            setIsPaused(false);
            options.onEnd?.();
          };
          audio.onerror = () => {
            cleanupAudioElement();
            setIsLoadingSpeech(false);
            speakWithBrowserFallback(cleaned, options);
          };

          await audio.play();
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setIsLoadingSpeech(false);
          speakWithBrowserFallback(cleaned, options);
        });
    },
    [cleanupAudioElement, settings.languageCode, settings.volume, speakWithBrowserFallback, stopSpeaking],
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

  const stopMediaRecorder = useCallback(() => {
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
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop race
      }
      recognitionRef.current = null;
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
  }, [stopWaveAnimation]);

  // Fallback recording using MediaRecorder + /api/transcribe when Web SpeechRecognition is unavailable
  const startServerTranscriptionCapture = useCallback(
    async (opts: {languageName: string; onFinalResult?: (transcript: string) => void}) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setRecognitionError(
          'Microphone is unavailable in this browser. You can type your answer below.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true});
        mediaStreamRef.current = stream;
        recordedChunksRef.current = [];

        const mimeType = MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

        const recorder = mimeType ? new MediaRecorder(stream, {mimeType}) : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          stopWaveAnimation();
          setIsListening(false);
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => t.stop());
            mediaStreamRef.current = null;
          }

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
            } else {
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
      } catch {
        setRecognitionError(
          'Microphone permission was denied. Allow mic access in your browser bar or type below.',
        );
        setIsListening(false);
      }
    },
    [startWaveAnimation, stopWaveAnimation],
  );

  const startListening = useCallback(
    (opts: {
      languageCode: string;
      languageName?: string;
      continuous?: boolean;
      onFinalResult?: (transcript: string) => void;
    }) => {
      stopSpeaking();
      stopListening();
      setRecognitionError(null);
      setInterimTranscript('');
      latestInterimRef.current = '';
      gotFinalRef.current = false;
      activeCallbackRef.current = opts.onFinalResult || null;

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        void startServerTranscriptionCapture({
          languageName: opts.languageName || opts.languageCode,
          onFinalResult: opts.onFinalResult,
        });
        return;
      }

      const recognition = new Ctor();
      recognition.lang = opts.languageCode;
      recognition.continuous = opts.continuous ?? false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        startWaveAnimation();
      };

      recognition.onresult = (event) => {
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
        stopWaveAnimation();
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setRecognitionError(
            'Microphone access was blocked. Allow microphone permission in your browser bar and try again.',
          );
        } else if (event.error === 'no-speech') {
          setRecognitionError('No speech detected. Tap Speak and talk clearly into the mic.');
        } else if (event.error === 'network' || event.error === 'service-not-allowed') {
          // Automatically fall back to MediaRecorder + Gemini Transcribe!
          void startServerTranscriptionCapture({
            languageName: opts.languageName || opts.languageCode,
            onFinalResult: opts.onFinalResult,
          });
        } else if (event.error !== 'aborted') {
          setRecognitionError(`Voice recognition stopped (${event.error}). You can also type below.`);
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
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
        recognitionRef.current = null;
        void startServerTranscriptionCapture({
          languageName: opts.languageName || opts.languageCode,
          onFinalResult: opts.onFinalResult,
        });
      }
    },
    [startServerTranscriptionCapture, startWaveAnimation, stopListening, stopSpeaking, stopWaveAnimation],
  );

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
        try {
          recognitionRef.current.abort();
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
    clearRecognitionError: () => setRecognitionError(null),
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
