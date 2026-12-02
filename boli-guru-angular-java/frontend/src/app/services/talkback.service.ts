import { Injectable, inject, signal } from '@angular/core';
import { SpeechService } from './speech.service';

@Injectable({ providedIn: 'root' })
export class TalkBackService {
  private readonly speech = inject(SpeechService);

  readonly enabled = signal(false);
  readonly exploreByHover = signal(true);
  readonly doubleTapToActivate = signal(false);
  readonly earconsEnabled = signal(true);
  readonly selectedControlId = signal<string | null>(null);
  readonly liveAnnouncement = signal('');

  private audioCtx: AudioContext | null = null;

  toggle(): void {
    const next = !this.enabled();
    this.enabled.set(next);
    if (next) {
      this.playEarcon(740, 0.08);
      this.announce('TalkBack enabled. Hover or focus any control to hear it spoken.', true);
    } else {
      this.speech.stopSpeaking();
      this.selectedControlId.set(null);
    }
  }

  announce(message: string, force = false): void {
    if (!this.enabled() && !force) return;
    this.liveAnnouncement.set(message);
    this.speech.speak(message, 'en-IN', 1.05, 1.0, 1.0);
  }

  handleControlInteraction(controlId: string, label: string, action: () => void): void {
    if (this.enabled() && this.doubleTapToActivate() && this.selectedControlId() !== controlId) {
      this.selectedControlId.set(controlId);
      this.playEarcon(540, 0.05);
      this.announce(`${label}. Selected. Tap again to activate.`, true);
      return;
    }
    if (this.enabled()) {
      this.playEarcon(860, 0.07);
    }
    action();
  }

  private playEarcon(frequency: number, duration: number): void {
    if (!this.earconsEnabled() || typeof window === 'undefined') return;
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    this.audioCtx ??= new Ctx();
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.frequency.value = frequency;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start();
    osc.stop(this.audioCtx.currentTime + duration);
  }
}
