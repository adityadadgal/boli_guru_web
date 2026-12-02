import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { SpeechService } from './services/speech.service';
import { TalkBackService } from './services/talkback.service';

interface Phrase {
  id: string;
  languageCode: string;
  languageLabel: string;
  category: string;
  text: string;
  transliteration?: string;
  translation: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="sr-only" aria-live="assertive">{{ talkBack.liveAnnouncement() }}</div>
    <header class="topbar">
      <h1>Boli-Guru</h1>
      <button (click)="talkBack.toggle()">
        {{ talkBack.enabled() ? 'TalkBack Active' : 'Enable TalkBack' }}
      </button>
    </header>

    <main class="workspace">
      <section class="composer">
        <label for="speech-input">Speech Text</label>
        <textarea id="speech-input" [(ngModel)]="inputText" rows="4"></textarea>
        <div class="actions">
          <button (click)="speakCurrent()">Speak</button>
          <button (click)="toggleListening()">
            {{ speech.isListening() ? 'Stop Listening' : 'Listen & Echo' }}
          </button>
        </div>
        <p *ngIf="speech.transcript()">Recognized: {{ speech.transcript() }}</p>
      </section>

      <section class="phrasebook">
        <h2>Phrasebook</h2>
        <article *ngFor="let p of phrases()">
          <strong>{{ p.text }}</strong>
          <span>{{ p.translation }}</span>
          <button (click)="speech.speak(p.text, p.languageCode)">Speak</button>
        </article>
      </section>
    </main>
  `,
})
export class AppComponent implements OnInit {
  readonly speech = inject(SpeechService);
  readonly talkBack = inject(TalkBackService);
  private readonly http = inject(HttpClient);

  readonly phrases = signal<Phrase[]>([]);
  inputText = 'नमस्ते, बोली-गुरु में आपका स्वागत है।';
  selectedLang = 'hi-IN';

  ngOnInit(): void {
    this.http.get<Phrase[]>('http://localhost:8080/api/phrases').subscribe({
      next: (data) => this.phrases.set(data),
      error: () => {},
    });
  }

  speakCurrent(): void {
    this.talkBack.handleControlInteraction('speak-btn', 'Speak text', () => {
      this.speech.speak(this.inputText, this.selectedLang);
    });
  }

  toggleListening(): void {
    if (this.speech.isListening()) {
      this.speech.stopListening();
    } else {
      this.speech.startListening(this.selectedLang, (spoken) => {
        this.speech.speak(spoken, this.selectedLang);
      });
    }
  }
}
