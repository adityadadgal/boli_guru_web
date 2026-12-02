export type AppSection = 'speak' | 'listen' | 'phrases' | 'talkback' | 'blueprint';

export type PhraseCategory =
  | 'Greetings'
  | 'Daily Needs'
  | 'Navigation & Help'
  | 'Learning & Practice'
  | 'Custom';

export interface LanguageOption {
  code: string;
  label: string;
  nativeName: string;
  sampleText: string;
}

export interface PhraseItem {
  id: string;
  languageCode: string;
  languageLabel: string;
  category: PhraseCategory;
  text: string;
  transliteration?: string;
  translation: string;
  tip?: string;
  favorite?: boolean;
  isCustom?: boolean;
}

export interface SpeechSettings {
  languageCode: string;
  voiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
}

export interface TalkBackConfig {
  enabled: boolean;
  exploreByHover: boolean;
  doubleTapToActivate: boolean;
  earconsEnabled: boolean;
  verbosity: 'concise' | 'detailed';
  highContrast: boolean;
  fontScale: 100 | 115 | 130;
}

export interface SpeechHistoryEntry {
  id: string;
  type: 'tts' | 'stt' | 'echo';
  text: string;
  languageCode: string;
  timestamp: number;
  accuracyPercent?: number;
}

export interface WordMatchResult {
  target: string;
  spoken?: string;
  status: 'matched' | 'close' | 'missed';
}

export interface PronunciationEvaluation {
  accuracyPercent: number;
  matchedCount: number;
  totalCount: number;
  words: WordMatchResult[];
  extraWords: string[];
}
