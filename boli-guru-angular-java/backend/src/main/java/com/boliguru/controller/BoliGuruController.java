package com.boliguru.controller;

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
