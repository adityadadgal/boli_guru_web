package com.boliguru.model;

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
