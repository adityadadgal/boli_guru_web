import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SpeechService {
  readonly voices = signal<SpeechSynthesisVoice[]>([]);
  readonly isSpeaking = signal(false);
  readonly isListening = signal(false);
  readonly transcript = signal('');
  readonly interimTranscript = signal('');

  private recognition: any = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => this.voices.set(window.speechSynthesis.getVoices());
      refreshVoices();
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    }
  }

  speak(text: string, lang = 'hi-IN', rate = 1.0, pitch = 1.0, volume = 1.0): void {
    if (!text.trim() || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    const match = this.voices().find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (match) utterance.voice = match;

    utterance.onstart = () => this.isSpeaking.set(true);
    utterance.onend = () => this.isSpeaking.set(false);
    utterance.onerror = () => this.isSpeaking.set(false);

    window.speechSynthesis.speak(utterance);
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking.set(false);
  }

  startListening(lang = 'hi-IN', onFinal?: (spoken: string) => void): void {
    const win = window as any;
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) return;

    this.stopSpeaking();
    this.recognition = new RecognitionCtor();
    this.recognition.lang = lang;
    this.recognition.interimResults = true;
    this.recognition.continuous = false;

    this.recognition.onstart = () => this.isListening.set(true);
    this.recognition.onend = () => {
      this.isListening.set(false);
      this.interimTranscript.set('');
    };
    this.recognition.onresult = (event: any) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalChunk += res[0].transcript;
        else interim += res[0].transcript;
      }
      this.interimTranscript.set(interim);
      if (finalChunk.trim()) {
        this.transcript.set(finalChunk.trim());
        onFinal?.(finalChunk.trim());
      }
    };

    this.recognition.start();
  }

  stopListening(): void {
    this.recognition?.stop();
    this.isListening.set(false);
  }
}
