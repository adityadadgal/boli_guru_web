package com.boliguru.service;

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
        return Arrays.stream(input.trim().split("\\s+"))
                .filter(token -> !normalize(token).isEmpty())
                .toList();
    }

    private String normalize(String word) {
        return Normalizer.normalize(word.toLowerCase(Locale.ROOT), Normalizer.Form.NFC)
                .replaceAll("[^\\p{L}\\p{N}]", "");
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
