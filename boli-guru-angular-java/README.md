# Boli-Guru Web Application (Angular 19 + Java 21 Spring Boot)

This standalone project implements the Boli-Guru speech synthesis, voice recognition, pronunciation evaluation, and Android TalkBack-inspired web accessibility architecture using **Angular 19** and **Java 21 Spring Boot 3.4**.

## Project Structure

- `backend/` — Java 21 + Spring Boot 3.4 REST API
  - `GET /api/phrases` & `POST /api/phrases` & `DELETE /api/phrases/{id}`
  - `GET /api/profile` & `PUT /api/profile` (speech & TalkBack settings)
  - `POST /api/pronunciation/evaluate` (deterministic word-level Levenshtein alignment)
- `frontend/` — Angular 19 standalone components + signals
  - `SpeechService` — Web Speech Synthesis (`speechSynthesis`) & Recognition (`SpeechRecognition`)
  - `TalkBackService` — Explore-by-hover narration, two-step double-tap activation, ARIA live announcements, and Web Audio earcons
  - `AppComponent` — Complete interactive UI wired to the Spring Boot backend

## Run Locally

### 1. Start the Java Spring Boot API (port 8080)
```bash
cd backend
mvn spring-boot:run
```

### 2. Start the Angular 19 Frontend (port 4200)
```bash
cd frontend
npm install
npm start
```

Open `http://localhost:4200` in Chrome or Edge for full Web Speech API support.
