import {
  Download,
  Mic,
  Plus,
  Search,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {FormEvent, useMemo, useState} from 'react';
import {SUPPORTED_LANGUAGES} from '../data/phrases';
import {PhraseCategory, PhraseItem} from '../types/speech';

interface PhrasebookViewProps {
  phrases: PhraseItem[];
  onSpeakPhrase: (phrase: PhraseItem, rate?: number) => void;
  onPracticePhrase: (phrase: PhraseItem) => void;
  onToggleFavorite: (id: string) => void;
  onAddPhrase: (phrase: Omit<PhraseItem, 'id'>) => void;
  onDeletePhrase: (id: string) => void;
  bindControl: (
    id: string,
    label: string,
    onActivate: () => void,
    opts?: {role?: string; hint?: string},
  ) => Record<string, unknown>;
}

const CATEGORIES: ('All' | 'Favorites' | PhraseCategory)[] = [
  'All',
  'Favorites',
  'Greetings',
  'Daily Needs',
  'Navigation & Help',
  'Learning & Practice',
  'Custom',
];

export function PhrasebookView({
  phrases,
  onSpeakPhrase,
  onPracticePhrase,
  onToggleFavorite,
  onAddPhrase,
  onDeletePhrase,
  bindControl,
}: PhrasebookViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Favorites' | PhraseCategory>('All');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add phrase form state
  const [newLangCode, setNewLangCode] = useState('hi-IN');
  const [newCategory, setNewCategory] = useState<PhraseCategory>('Custom');
  const [newText, setNewText] = useState('');
  const [newTransliteration, setNewTransliteration] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newTip, setNewTip] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return phrases.filter((p) => {
      if (categoryFilter === 'Favorites' && !p.favorite) return false;
      if (categoryFilter !== 'All' && categoryFilter !== 'Favorites' && p.category !== categoryFilter) {
        return false;
      }
      if (langFilter !== 'all' && p.languageCode !== langFilter) return false;
      if (!q) return true;
      return (
        p.text.toLowerCase().includes(q) ||
        p.translation.toLowerCase().includes(q) ||
        (p.transliteration?.toLowerCase().includes(q) ?? false) ||
        p.languageLabel.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, langFilter, phrases, search]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newText.trim() || !newTranslation.trim()) return;
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.code === newLangCode);
    onAddPhrase({
      languageCode: newLangCode,
      languageLabel: langObj ? langObj.label : newLangCode,
      category: newCategory,
      text: newText.trim(),
      transliteration: newTransliteration.trim() || undefined,
      translation: newTranslation.trim(),
      tip: newTip.trim() || undefined,
      favorite: false,
      isCustom: true,
    });
    setNewText('');
    setNewTransliteration('');
    setNewTranslation('');
    setNewTip('');
    setShowAddForm(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(phrases, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'boli-guru-phrases.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="phrasebook-heading" className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="phrasebook-heading"
            className="font-display text-3xl font-semibold tracking-tight text-slate-900 text-balance dark:text-white"
          >
            Quick Phrasebook
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            One-tap assistive communication board and multilingual practice library saved locally on your device.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            {...bindControl('export-phrases-btn', 'Export phrasebook JSON', handleExportJson, {
              role: 'Button',
              hint: 'Downloads all phrases as a JSON file',
            })}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
            {...bindControl(
              'add-phrase-toggle',
              showAddForm ? 'Close new phrase form' : 'Add custom phrase',
              () => setShowAddForm((prev) => !prev),
              {role: 'Button', hint: 'Opens form to create a custom spoken phrase'},
            )}
          >
            {showAddForm ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{showAddForm ? 'Cancel' : 'Add Phrase'}</span>
          </button>
        </div>
      </div>

      {/* Add Custom Phrase Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Create Custom Phrase
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="new-phrase-lang"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Language
              </label>
              <select
                id="new-phrase-lang"
                value={newLangCode}
                onChange={(e) => setNewLangCode(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-phrase-cat"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id="new-phrase-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as PhraseCategory)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="Custom">Custom</option>
                <option value="Greetings">Greetings</option>
                <option value="Daily Needs">Daily Needs</option>
                <option value="Navigation & Help">Navigation & Help</option>
                <option value="Learning & Practice">Learning & Practice</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label
                htmlFor="new-phrase-text"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Spoken Phrase (Native Script or English)
              </label>
              <input
                id="new-phrase-text"
                type="text"
                required
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="e.g., कृपया मेरी सहायता करें।"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="new-phrase-translit"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Transliteration (Optional)
              </label>
              <input
                id="new-phrase-translit"
                type="text"
                value={newTransliteration}
                onChange={(e) => setNewTransliteration(e.target.value)}
                placeholder="e.g., Kripaya meri sahayata karein."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="new-phrase-translation"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Meaning / Translation
              </label>
              <input
                id="new-phrase-translation"
                type="text"
                required
                value={newTranslation}
                onChange={(e) => setNewTranslation(e.target.value)}
                placeholder="e.g., Please help me."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="md:col-span-2">
              <label
                htmlFor="new-phrase-tip"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Pronunciation Note (Optional)
              </label>
              <input
                id="new-phrase-tip"
                type="text"
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                placeholder="e.g., Keep a steady, polite cadence."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer dark:bg-blue-600"
            >
              Save Phrase
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/75 p-1 dark:bg-slate-800">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs font-semibold dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phrases..."
              aria-label="Search phrases"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by language"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="all">All Languages</option>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Phrase Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No phrases match your current filter.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Clear your search or add a new custom phrase for instant speech playback.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryFilter('All');
              setLangFilter('all');
            }}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((phrase) => (
            <article
              key={phrase.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{phrase.languageLabel}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{phrase.category}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={phrase.favorite ? 'Remove from favorites' : 'Add to favorites'}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-500 cursor-pointer dark:hover:bg-slate-800"
                      {...bindControl(
                        `fav-${phrase.id}`,
                        phrase.favorite ? 'Remove favorite' : 'Mark favorite',
                        () => onToggleFavorite(phrase.id),
                        {role: 'Toggle button', hint: 'Pin phrase to favorites'},
                      )}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          phrase.favorite ? 'fill-amber-400 text-amber-500' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {phrase.isCustom && (
                      <button
                        type="button"
                        aria-label="Delete custom phrase"
                        onClick={() => onDeletePhrase(phrase.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="mt-2 font-display text-lg font-semibold leading-snug text-slate-900 dark:text-white">
                  {phrase.text}
                </h3>
                {phrase.transliteration && (
                  <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {phrase.transliteration}
                  </p>
                )}
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  {phrase.translation}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                  {...bindControl(
                    `phrase-speak-${phrase.id}`,
                    `Speak ${phrase.translation}`,
                    () => onSpeakPhrase(phrase, 1.0),
                    {role: 'Button', hint: `Speaks phrase in ${phrase.languageLabel}`},
                  )}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  {...bindControl(
                    `phrase-slow-${phrase.id}`,
                    `Speak slowly: ${phrase.translation}`,
                    () => onSpeakPhrase(phrase, 0.72),
                    {role: 'Button', hint: 'Speaks at slow learning speed'},
                  )}
                >
                  0.72×
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  {...bindControl(
                    `phrase-practice-${phrase.id}`,
                    `Practice ${phrase.translation}`,
                    () => onPracticePhrase(phrase),
                    {role: 'Button', hint: 'Opens this phrase in Pronunciation Drill'},
                  )}
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Drill</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
