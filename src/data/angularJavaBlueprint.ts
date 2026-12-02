export interface BlueprintFile {
  path: string;
  layer: 'Backend (Java 21 · Spring Boot)' | 'Frontend (Angular 19)' | 'Guide';
  language: string;
  summary: string;
  content: string;
}

export const ANGULAR_JAVA_FILES: BlueprintFile[] = [
  {
    path: 'boli-guru-angular-java/README.md',
    layer: 'Guide',
    language: 'markdown',
    summary: 'Setup and run instructions for the Angular 19 frontend and Java 21 Spring Boot backend.',
    content: `# Boli-Guru Web Application (Angular 19 + Java 21 Spring Boot)

This directory contains the complete Angular + Java Spring Boot project structure mirroring the Boli-Guru Android app's speech synthesis, voice recognition, pronunciation checking, and TalkBack accessibility capabilities.

## Architecture
- **backend/** — Java 21 + Spring Boot 3.4 REST API
  - Phrasebook CRUD endpoints (\`/api/phrases\`)
  - Speech & TalkBack profile persistence (\`/api/profile\`)
  - Deterministic word-level pronunciation scoring (\`/api/pronunciation/evaluate\`)
- **frontend/** — Angular 19 Standalone Components + Signals
  - \`SpeechService\` wrapping browser Web Speech Synthesis & SpeechRecognition APIs
  - \`TalkBackService\` implementing Android TalkBack-inspired focus readout, explore-by-hover, double-tap activation, and Web Audio earcons
  - \`BoliGuruApiService\` communicating with the Spring Boot backend

## Running Locally

### 1. Start the Java Spring Boot API (Port 8080)
\`\`\`bash
cd boli-guru-angular-java/backend
mvn spring-boot:run
\`\`\`

### 2. Start the Angular Frontend (Port 4200)
\`\`\`bash
cd boli-guru-angular-java/frontend
npm install
npm start
\`\`\`

Open \`http://localhost:4200\` in Chrome or Edge for full Web Speech synthesis and recognition support.
`,
  },
  {
    path: 'boli-guru-angular-java/backend/pom.xml',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'xml',
    summary: 'Maven configuration targeting Java 21 and Spring Boot 3.4 Web.',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>

  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.4.0</version>
    <relativePath/>
  </parent>

  <groupId>com.boliguru</groupId>
  <artifactId>boli-guru-backend</artifactId>
  <version>1.0.0</version>
  <name>Boli-Guru Backend</name>
  <description>Spring Boot REST API for Boli-Guru Speech and TalkBack web application</description>

  <properties>
    <java.version>21</java.version>
  </properties>

  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-validation</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-test</artifactId>
      <scope>test</scope>
    </dependency>
  </dependencies>

  <build>
    <plugins>
      <plugin>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-maven-plugin</artifactId>
      </plugin>
    </plugins>
  </build>
</project>
`,
  },
  {
    path: 'boli-guru-angular-java/backend/src/main/java/com/boliguru/BoliGuruApplication.java',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'java',
    summary: 'Spring Boot entry point with CORS configuration for the Angular client.',
    content: `package com.boliguru;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@SpringBootApplication
public class BoliGuruApplication {

    public static void main(String[] args) {
        SpringApplication.run(BoliGuruApplication.class, args);
    }

    @Bean
    public WebMvcConfigurer corsConfigurer() {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins("http://localhost:4200")
                        .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS");
            }
        };
    }
}
`,
  },
  {
    path: 'boli-guru-angular-java/backend/src/main/java/com/boliguru/model/Phrase.java',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'java',
    summary: 'Immutable Java record representing a multilingual phrasebook entry.',
    content: `package com.boliguru.model;

import jakarta.validation.constraints.NotBlank;

public record Phrase(
        String id,
        @NotBlank String languageCode,
        @NotBlank String languageLabel,
        @NotBlank String category,
        @NotBlank String text,
        String transliteration,
        @NotBlank String translation,
        String tip,
        boolean favorite
) {}
`,
  },
  {
    path: 'boli-guru-angular-java/backend/src/main/java/com/boliguru/model/SpeechProfile.java',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'java',
    summary: 'Java record holding speech rate, pitch, volume, and TalkBack accessibility preferences.',
    content: `package com.boliguru.model;

public record SpeechProfile(
        String languageCode,
        double rate,
        double pitch,
        double volume,
        boolean talkBackEnabled,
        boolean exploreByHover,
        boolean doubleTapToActivate,
        boolean earconsEnabled,
        boolean highContrast
) {
    public static SpeechProfile defaults() {
        return new SpeechProfile("hi-IN", 1.0, 1.0, 1.0, false, true, false, true, false);
    }
}
`,
  },
  {
    path: 'boli-guru-angular-java/backend/src/main/java/com/boliguru/service/PronunciationService.java',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'java',
    summary: 'Word-level Levenshtein alignment service evaluating spoken transcripts against target phrases.',
    content: `package com.boliguru.service;

import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.*;

@Service
public class PronunciationService {

    public record WordScore(String target, String spoken, String status) {}
    public record EvaluationResult(int accuracyPercent, int matchedCount, int totalCount, List<WordScore> words) {}

    public EvaluationResult evaluate(String targetPhrase, String spokenTranscript) {
        List<String> targetTokens = tokenize(targetPhrase);
        List<String> spokenTokens = tokenize(spokenTranscript);

        if (targetTokens.isEmpty()) {
            return new EvaluationResult(0, 0, 0, List.of());
        }

        Set<Integer> used = new HashSet<>();
        List<WordScore> scores = new ArrayList<>();
        double weighted = 0.0;
        int matched = 0;

        for (String rawTarget : targetTokens) {
            String normTarget = normalize(rawTarget);
            int bestIdx = -1;
            double bestSim = 0.0;

            for (int j = 0; j < spokenTokens.size(); j++) {
                if (used.contains(j)) continue;
                double sim = similarity(normTarget, normalize(spokenTokens.get(j)));
                if (sim > bestSim && sim >= 0.65) {
                    bestSim = sim;
                    bestIdx = j;
                }
            }

            if (bestIdx != -1) {
                used.add(bestIdx);
                if (bestSim >= 0.92) {
                    scores.add(new WordScore(rawTarget, spokenTokens.get(bestIdx), "matched"));
                    weighted += 1.0;
                } else {
                    scores.add(new WordScore(rawTarget, spokenTokens.get(bestIdx), "close"));
                    weighted += 0.65;
                }
                matched++;
            } else {
                scores.add(new WordScore(rawTarget, null, "missed"));
            }
        }

        int percent = (int) Math.round((weighted / targetTokens.size()) * 100.0);
        return new EvaluationResult(percent, matched, targetTokens.size(), scores);
    }

    private List<String> tokenize(String input) {
        if (input == null || input.isBlank()) return List.of();
        return Arrays.stream(input.trim().split("\\\\s+"))
                .filter(token -> !normalize(token).isEmpty())
                .toList();
    }

    private String normalize(String word) {
        return Normalizer.normalize(word.toLowerCase(Locale.ROOT), Normalizer.Form.NFC)
                .replaceAll("[^\\\\p{L}\\\\p{N}]", "");
    }

    private double similarity(String a, String b) {
        if (a.isEmpty() || b.isEmpty()) return 0.0;
        if (a.equals(b)) return 1.0;
        int dist = levenshtein(a, b);
        return 1.0 - ((double) dist / Math.max(a.length(), b.length()));
    }

    private int levenshtein(String a, String b) {
        int[][] dp = new int[a.length() + 1][b.length() + 1];
        for (int i = 0; i <= a.length(); i++) dp[i][0] = i;
        for (int j = 0; j <= b.length(); j++) dp[0][j] = j;
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                dp[i][j] = Math.min(Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1), dp[i - 1][j - 1] + cost);
            }
        }
        return dp[a.length()][b.length()];
    }
}
`,
  },
  {
    path: 'boli-guru-angular-java/backend/src/main/java/com/boliguru/controller/BoliGuruController.java',
    layer: 'Backend (Java 21 · Spring Boot)',
    language: 'java',
    summary: 'REST controller exposing phrasebook management, TalkBack profile sync, and pronunciation scoring.',
    content: `package com.boliguru.controller;

import com.boliguru.model.Phrase;
import com.boliguru.model.SpeechProfile;
import com.boliguru.service.PronunciationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicReference;

@RestController
@RequestMapping("/api")
public class BoliGuruController {

    private final PronunciationService pronunciationService;
    private final List<Phrase> phrases = new CopyOnWriteArrayList<>();
    private final AtomicReference<SpeechProfile> profile = new AtomicReference<>(SpeechProfile.defaults());

    public BoliGuruController(PronunciationService pronunciationService) {
        this.pronunciationService = pronunciationService;
        phrases.add(new Phrase("p-hi-1", "hi-IN", "Hindi", "Greetings",
                "नमस्ते, आप कैसे हैं?", "Namaste, aap kaise hain?", "Hello, how are you?",
                "Keep the final nasal sound soft.", true));
        phrases.add(new Phrase("p-en-1", "en-IN", "English (India)", "Greetings",
                "Good morning! Let us begin today's speaking session.", null,
                "Warm opening phrase for speech practice.",
                "Articulate each consonant cleanly.", true));
        phrases.add(new Phrase("p-mr-1", "mr-IN", "Marathi", "Greetings",
                "नमस्कार, तुम्ही कसे आहात?", "Namaskar, tumhi kase aahat?", "Hello, how are you?",
                "Pronounce the long 'aa' clearly.", false));
    }

    @GetMapping("/phrases")
    public List<Phrase> listPhrases(@RequestParam(required = false) String lang) {
        if (lang == null || lang.isBlank()) {
            return phrases;
        }
        return phrases.stream()
                .filter(p -> p.languageCode().equalsIgnoreCase(lang))
                .toList();
    }

    @PostMapping("/phrases")
    @ResponseStatus(HttpStatus.CREATED)
    public Phrase createPhrase(@Valid @RequestBody Phrase input) {
        Phrase created = new Phrase(
                UUID.randomUUID().toString(),
                input.languageCode(),
                input.languageLabel(),
                input.category(),
                input.text(),
                input.transliteration(),
                input.translation(),
                input.tip(),
                input.favorite()
        );
        phrases.add(0, created);
        return created;
    }

    @DeleteMapping("/phrases/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePhrase(@PathVariable String id) {
        phrases.removeIf(p -> p.id().equals(id));
    }

    @GetMapping("/profile")
    public SpeechProfile getProfile() {
        return profile.get();
    }

    @PutMapping("/profile")
    public SpeechProfile updateProfile(@RequestBody SpeechProfile updated) {
        profile.set(updated);
        return updated;
    }

    public record EvaluationRequest(String targetPhrase, String spokenTranscript) {}

    @PostMapping("/pronunciation/evaluate")
    public PronunciationService.EvaluationResult evaluate(@RequestBody EvaluationRequest request) {
        return pronunciationService.evaluate(request.targetPhrase(), request.spokenTranscript());
    }
}
`,
  },
  {
    path: 'boli-guru-angular-java/frontend/src/app/services/speech.service.ts',
    layer: 'Frontend (Angular 19)',
    language: 'typescript',
    summary: 'Angular injectable signal-based service for Web Speech TTS & SpeechRecognition STT.',
    content: `import { Injectable, signal } from '@angular/core';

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
`,
  },
  {
    path: 'boli-guru-angular-java/frontend/src/app/services/talkback.service.ts',
    layer: 'Frontend (Angular 19)',
    language: 'typescript',
    summary: 'Angular service implementing Android TalkBack focus narration, double-tap activation, and Web Audio earcons.',
    content: `import { Injectable, inject, signal } from '@angular/core';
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
      this.announce(\`\${label}. Selected. Tap again to activate.\`, true);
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
`,
  },
  {
    path: 'boli-guru-angular-java/frontend/src/app/app.component.ts',
    layer: 'Frontend (Angular 19)',
    language: 'typescript',
    summary: 'Root Angular 19 standalone component connecting TTS, STT Echo, TalkBack announcements, and Spring Boot API.',
    content: `import { Component, OnInit, inject, signal } from '@angular/core';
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
  template: \`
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
  \`,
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
`,
  },
];
