package com.boliguru.model;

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
