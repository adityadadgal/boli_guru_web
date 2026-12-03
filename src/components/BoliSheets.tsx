import {Check, Search, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  ALL_INDIAN_BOARDS,
  BOLI_LANGUAGES,
  BoliLanguage,
  EducationBoard,
  StudentProfile,
} from '../data/boliGuruData';

/* ==================== BOARD PICKER BOTTOM SHEET ==================== */
export function BoardPickerSheet({
  open,
  selectedCode,
  onSelect,
  onClose,
}: {
  open: boolean;
  selectedCode: string;
  onSelect: (board: EducationBoard) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = ALL_INDIAN_BOARDS.filter(
    (b) =>
      !q ||
      b.shortName.toLowerCase().includes(q) ||
      b.fullName.toLowerCase().includes(q) ||
      b.state.toLowerCase().includes(q) ||
      b.authority.toLowerCase().includes(q),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-[460px] flex-col gap-3 rounded-t-[28px] bg-[var(--bg-cream)] px-4.5 pb-6 pt-3.5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--bg-border)]" />
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#00796B]">
            Select School Education Board
          </h3>
          <button
            type="button"
            aria-label="Close board selector"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full text-[var(--bg-ink)] hover:bg-black/5 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bg-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 36 Indian boards (Maharashtra, CBSE, ICSE...)"
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--bg-ink)]"
          />
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto pr-1">
          {filtered.map((b) => {
            const active = b.code === selectedCode;
            return (
              <button
                key={b.code}
                type="button"
                onClick={() => {
                  onSelect(b);
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#00796B] bg-[var(--bg-peacock-container)]'
                    : 'border-[var(--bg-border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-variant)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[var(--bg-ink)]">{b.shortName}</div>
                  <div className="text-xs text-[var(--bg-muted)]">
                    {b.state} • {b.authority}
                  </div>
                </div>
                {active && <Check className="h-4.5 w-4.5 shrink-0 text-[#00796B]" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== LANGUAGE PICKER BOTTOM SHEET ==================== */
export function LanguagePickerSheet({
  open,
  selectedCode,
  onSelect,
  onClose,
}: {
  open: boolean;
  selectedCode: string;
  onSelect: (lang: BoliLanguage) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = BOLI_LANGUAGES.filter(
    (l) =>
      !q ||
      l.englishName.toLowerCase().includes(q) ||
      l.nativeName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-[460px] flex-col gap-3 rounded-t-[28px] bg-[var(--bg-cream)] px-4.5 pb-6 pt-3.5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--bg-border)]" />
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#E65100]">
            Select Learning Language
          </h3>
          <button
            type="button"
            aria-label="Close language selector"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full text-[var(--bg-ink)] hover:bg-black/5 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search मराठी, हिन्दी, தமிழ், বাংলা..."
          className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--bg-ink)]"
        />

        <div className="flex flex-col gap-2 overflow-y-auto pr-1">
          {filtered.map((l) => {
            const active = l.code === selectedCode;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  onSelect(l);
                  onClose();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#E65100] bg-[var(--bg-marigold-container)]'
                    : 'border-[var(--bg-border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-variant)]'
                }`}
              >
                <div>
                  <div className="text-sm font-extrabold text-[var(--bg-ink)]">
                    {l.nativeName} • {l.englishName}
                  </div>
                  <div className="text-[11px] font-semibold text-[#2E7D32]">
                    Voice In ✓ • Voice Out ✓ • Full Support
                  </div>
                </div>
                {active && <Check className="h-4.5 w-4.5 shrink-0 text-[#E65100]" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== EDIT STUDENT DATA DIALOG ==================== */
export function EditStudentDialog({
  open,
  profile,
  onSave,
  onClose,
}: {
  open: boolean;
  profile: StudentProfile;
  onSave: (patch: Partial<StudentProfile>) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(profile.childName);
  const [classLevel, setClassLevel] = useState(profile.classLevel);
  const [boardCode, setBoardCode] = useState(profile.boardCode);
  const [languageCode, setLanguageCode] = useState(profile.languageCode);

  useEffect(() => {
    if (open) {
      setName(profile.childName);
      setClassLevel(profile.classLevel);
      setBoardCode(profile.boardCode);
      setLanguageCode(profile.languageCode);
    }
  }, [open, profile]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/45 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[410px] flex-col gap-3 overflow-y-auto rounded-[28px] bg-[var(--bg-cream)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-xl font-bold text-[#00796B]">Edit Student Data</h3>
        <p className="text-xs leading-relaxed text-[var(--bg-muted)]">
          Update Class, School Board, Name, or Learning Language anytime. All lessons, voice guidance, and quizzes automatically sync.
        </p>

        <div>
          <label className="mb-1 block text-xs font-extrabold text-[var(--bg-ink)]">
            Student Name
          </label>
          <input
            type="text"
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--bg-ink)]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-extrabold text-[var(--bg-ink)]">
            Select Class (Std 1 – 5)
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassLevel(cls)}
                className={`h-11 rounded-xl border font-display text-base font-bold cursor-pointer ${
                  classLevel === cls
                    ? 'border-[#E65100] bg-[#E65100] text-white'
                    : 'border-[var(--bg-border)] bg-[var(--bg-surface)] text-[var(--bg-ink)]'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-extrabold text-[var(--bg-ink)]">
            School Education Board (All 36 Boards)
          </label>
          <select
            value={boardCode}
            onChange={(e) => setBoardCode(e.target.value)}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--bg-ink)]"
          >
            {ALL_INDIAN_BOARDS.map((b) => (
              <option key={b.code} value={b.code}>
                {b.shortName} ({b.state})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-extrabold text-[var(--bg-ink)]">
            Learning Language
          </label>
          <select
            value={languageCode}
            onChange={(e) => setLanguageCode(e.target.value)}
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--bg-ink)]"
          >
            {BOLI_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.englishName})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] text-sm font-extrabold text-[var(--bg-ink)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({
                childName: name.trim() || profile.childName,
                classLevel,
                boardCode,
                languageCode,
              });
              onClose();
            }}
            className="min-h-[46px] rounded-2xl bg-[#00796B] text-sm font-extrabold text-white cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
