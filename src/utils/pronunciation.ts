import {PronunciationEvaluation, WordMatchResult} from '../types/speech';

function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({length: m + 1}, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function wordSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = levenshtein(a, b);
  return 1 - dist / Math.max(a.length, b.length);
}

/**
 * Deterministic word-by-word alignment comparing a spoken transcript against a target phrase.
 */
export function evaluatePronunciation(
  targetPhrase: string,
  spokenTranscript: string,
): PronunciationEvaluation {
  const targetTokens = targetPhrase
    .trim()
    .split(/\s+/)
    .filter((t) => normalizeWord(t).length > 0);
  const spokenTokens = spokenTranscript
    .trim()
    .split(/\s+/)
    .filter((t) => normalizeWord(t).length > 0);

  if (targetTokens.length === 0) {
    return {
      accuracyPercent: 0,
      matchedCount: 0,
      totalCount: 0,
      words: [],
      extraWords: spokenTokens,
    };
  }

  const usedSpoken = new Set<number>();
  const words: WordMatchResult[] = [];
  let weightedScore = 0;
  let matchedCount = 0;

  for (let i = 0; i < targetTokens.length; i++) {
    const rawTarget = targetTokens[i];
    const normTarget = normalizeWord(rawTarget);

    let bestIndex = -1;
    let bestSim = 0;

    // Prefer nearby spoken words first to keep natural reading order
    for (let j = 0; j < spokenTokens.length; j++) {
      if (usedSpoken.has(j)) continue;
      const normSpoken = normalizeWord(spokenTokens[j]);
      const sim = wordSimilarity(normTarget, normSpoken);
      const proximityBonus = Math.abs(i - j) <= 2 ? 0.03 : 0;
      if (sim + proximityBonus > bestSim && sim >= 0.65) {
        bestSim = sim;
        bestIndex = j;
      }
    }

    if (bestIndex !== -1) {
      usedSpoken.add(bestIndex);
      if (bestSim >= 0.92) {
        words.push({target: rawTarget, spoken: spokenTokens[bestIndex], status: 'matched'});
        weightedScore += 1;
        matchedCount += 1;
      } else {
        words.push({target: rawTarget, spoken: spokenTokens[bestIndex], status: 'close'});
        weightedScore += 0.65;
        matchedCount += 1;
      }
    } else {
      words.push({target: rawTarget, status: 'missed'});
    }
  }

  const extraWords = spokenTokens.filter((_, idx) => !usedSpoken.has(idx));
  const accuracyPercent = Math.round((weightedScore / targetTokens.length) * 100);

  return {
    accuracyPercent,
    matchedCount,
    totalCount: targetTokens.length,
    words,
    extraWords,
  };
}
