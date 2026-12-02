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
  const [isPaused, setIsPaused] = useState(false);
  const [activeCharIndex, setActiveCharIndex] = useState<number>(-1);
  const [speakingText, setSpeakingText] = useState<string>('');

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [recognitionError, setRecognitionError] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(() => Array(20).fill(0.08));

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const boundarySeenRef = useRef<boolean>(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported = getSpeechRecognitionCtor() !== null;

  // Load browser voices
  useEffect(() => {
    if (!ttsSupported) return;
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
  }, [ttsSupported]);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    clearFallbackTimer();
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveCharIndex(-1);
    setSpeakingText('');
  }, [clearFallbackTimer, ttsSupported]);

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      const cleaned = text.trim();
      if (!ttsSupported || !cleaned) return;

      clearFallbackTimer();
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleaned);
      const targetLang = options.languageCode || settings.languageCode;
      const targetVoiceURI = options.voiceURI ?? settings.voiceURI;
      const targetRate = options.rate ?? settings.rate;
      const targetPitch = options.pitch ?? settings.pitch;
      const targetVolume = options.volume ?? settings.volume;

      utterance.lang = targetLang;
      utterance.rate = Math.min(2, Math.max(0.5, targetRate));
      utterance.pitch = Math.min(2, Math.max(0.5, targetPitch));
      utterance.volume = Math.min(1, Math.max(0, targetVolume));

      const availableVoices = window.speechSynthesis.getVoices();
      const matchedVoice =
        (targetVoiceURI && availableVoices.find((v) => v.voiceURI === targetVoiceURI)) ||
        availableVoices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        availableVoices.find((v) =>
          v.lang.toLowerCase().startsWith(targetLang.split('-')[0].toLowerCase()),
        );

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      if (!options.isSystemAnnouncement) {
        setSpeakingText(cleaned);
        setActiveCharIndex(0);
        boundarySeenRef.current = false;
      }

      utterance.onstart = () => {
        if (!options.isSystemAnnouncement) {
          setIsSpeaking(true);
          setIsPaused(false);

          // Graceful word-tracking fallback when browser voice does not emit onboundary events
          const words = cleaned.split(/\s+/);
          const msPerWord = Math.max(180, Math.round(360 / utterance.rate));
          let cursor = 0;
          let wordIdx = 0;

          fallbackTimerRef.current = window.setInterval(() => {
            if (boundarySeenRef.current || window.speechSynthesis.paused) return;
            wordIdx += 1;
            if (wordIdx < words.length) {
              cursor = cleaned.indexOf(words[wordIdx], cursor + 1);
              if (cursor >= 0) {
                setActiveCharIndex(cursor);
              }
            }
          }, msPerWord);
        }
      };

      utterance.onboundary = (event) => {
        if (!options.isSystemAnnouncement && typeof event.charIndex === 'number') {
          boundarySeenRef.current = true;
          setActiveCharIndex(event.charIndex);
        }
      };

      utterance.onend = () => {
        clearFallbackTimer();
        if (!options.isSystemAnnouncement) {
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
        }
        options.onEnd?.();
      };

      utterance.onerror = () => {
        clearFallbackTimer();
        if (!options.isSystemAnnouncement) {
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveCharIndex(-1);
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [clearFallbackTimer, settings, ttsSupported],
  );

  const pauseSpeaking = useCallback(() => {
    if (!ttsSupported || !isSpeaking) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  }, [isSpeaking, ttsSupported]);

  const resumeSpeaking = useCallback(() => {
    if (!ttsSupported || !isPaused) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [isPaused, ttsSupported]);

  // Live microphone audio meter cleanup
  const stopAudioMeter = useCallback(() => {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    setAudioLevels(Array(20).fill(0.08));
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;

      const audioCtx = new AudioCtx();
      micAudioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const update = () => {
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        for (let i = 0; i < 20; i++) {
          const val = dataArray[i % dataArray.length] / 255;
          bars.push(Math.max(0.08, Math.min(1, val * 1.35)));
        }
        setAudioLevels(bars);
        analyserRafRef.current = requestAnimationFrame(update);
      };
      update();
    } catch {
      // Microphone permission may still be handled by SpeechRecognition alone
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
    stopAudioMeter();
    setIsListening(false);
  }, [stopAudioMeter]);

  const startListening = useCallback(
    (opts: {
      languageCode: string;
      continuous?: boolean;
      onFinalResult?: (transcript: string) => void;
    }) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setRecognitionError(
          'Speech recognition is unavailable in this browser. Try Chrome or Edge, or type directly to practice.',
        );
        return;
      }

      stopSpeaking();
      stopListening();
      setRecognitionError(null);
      setInterimTranscript('');

      const recognition = new Ctor();
      recognition.lang = opts.languageCode;
      recognition.continuous = opts.continuous ?? false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        startAudioMeter();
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

        setInterimTranscript(interim);

        if (finalizedChunk.trim()) {
          setFinalTranscript((prev) => {
            const combined = prev ? `${prev.trim()} ${finalizedChunk.trim()}` : finalizedChunk.trim();
            return combined;
          });
          opts.onFinalResult?.(finalizedChunk.trim());
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setRecognitionError(
            'Microphone access was blocked. Allow microphone permission in your browser bar and try again.',
          );
        } else if (event.error === 'no-speech') {
          setRecognitionError('No speech was detected. Speak clearly closer to your microphone.');
        } else if (event.error !== 'aborted') {
          setRecognitionError(`Speech recognition stopped (${event.error}).`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        stopAudioMeter();
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setRecognitionError('Unable to start microphone listening. Please try again.');
        setIsListening(false);
      }
    },
    [startAudioMeter, stopAudioMeter, stopListening, stopSpeaking],
  );

  const clearTranscript = useCallback(() => {
    setFinalTranscript('');
    setInterimTranscript('');
    setRecognitionError(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearFallbackTimer();
      stopAudioMeter();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [clearFallbackTimer, stopAudioMeter]);

  return {
    ttsSupported,
    sttSupported,
    voices,
    isSpeaking,
    isPaused,
    activeCharIndex,
    speakingText,
    isListening,
    interimTranscript,
    finalTranscript,
    setFinalTranscript,
    recognitionError,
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
