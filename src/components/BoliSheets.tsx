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
      b.code.toLowerCase().includes(q) ||
      b.shortName.toLowerCase().includes(q) ||
      b.fullName.toLowerCase().includes(q) ||
      b.state.toLowerCase().includes(q) ||
      b.authority.toLowerCase().includes(q),
  );

  const nationalBoards = filtered.filter((b) => b.isNational);
  const stateBoards = filtered.filter((b) => !b.isNational);

  const renderBoardRow = (b: EducationBoard) => {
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
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full flex-col gap-3 rounded-t-[28px] bg-[var(--bg-cream)] px-4.5 pb-6 pt-3.5 shadow-2xl sm:max-w-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--bg-border)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#00796B] sm:text-xl">
              Select School Education Board
            </h3>
            <p className="text-[11px] font-semibold text-[var(--bg-muted)] sm:text-xs">
              All 36 National, International, State &amp; UT Boards
            </p>
          </div>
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

        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          {nationalBoards.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="px-1 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-[#00796B]">
                National &amp; International Boards
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {nationalBoards.map(renderBoardRow)}
              </div>
            </div>
          )}
          {stateBoards.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="px-1 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-[#E65100]">
                Indian State &amp; UT Boards
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {stateBoards.map(renderBoardRow)}
              </div>
            </div>
          )}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-xs font-semibold text-[var(--bg-muted)]">
              No boards matched &ldquo;{query}&rdquo;
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== LANGUAGE PICKER BOTTOM SHEET ==================== */
export function LanguagePickerSheet({
  open,
  title = 'Select Learning Language',
  selectedCode,
  onSelect,
  onClose,
}: {
  open: boolean;
  title?: string;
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
      l.code.toLowerCase().includes(q) ||
      l.voiceAliases.some((a) => a.toLowerCase().includes(q)),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full flex-col gap-3 rounded-t-[28px] bg-[var(--bg-cream)] px-4.5 pb-6 pt-3.5 shadow-2xl sm:max-w-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--bg-border)] sm:hidden" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#E65100] sm:text-xl">{title}</h3>
            <p className="text-[11px] font-semibold text-[var(--bg-muted)] sm:text-xs">
              22 Scheduled Indian Languages + English (23 Total)
            </p>
          </div>
          <button
            type="button"
            aria-label="Close language selector"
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
            placeholder="Search मराठी, हिन्दी, தமிழ், বাংলা, संस्कृतम्..."
            className="w-full rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--bg-ink)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {filtered.map((l) => {
            const active = l.code === selectedCode;
            const badgeClass =
              l.testingStatus === 'VERIFIED'
                ? 'bg-[var(--bg-banyan-container)] text-[#2E7D32]'
                : l.testingStatus === 'BETA'
                  ? 'bg-[var(--bg-turmeric-container)] text-[var(--bg-on-turmeric-container)]'
                  : 'bg-[var(--bg-surface-variant)] text-[var(--bg-muted)]';
            const badgeLabel =
              l.testingStatus === 'VERIFIED'
                ? 'Verified'
                : l.testingStatus === 'BETA'
                  ? 'Beta'
                  : 'Text Mode';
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
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-extrabold text-[var(--bg-ink)]">
                      {l.nativeName} · {l.englishName}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeClass}`}
                    >
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[var(--bg-muted)]">
                    UI ✓ · AI ✓ · Voice In {l.sttAvailable ? '✓' : '·'} · Voice Out{' '}
                    {l.ttsAvailable ? '✓' : '·'}
                  </div>
                  {l.testingStatus !== 'VERIFIED' && (
                    <div className="mt-0.5 line-clamp-1 text-[10.5px] text-[var(--bg-muted)]">
                      {l.limitationNoticeNative}
                    </div>
                  )}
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
        className="flex max-h-[88vh] w-full max-w-[420px] flex-col gap-3 overflow-y-auto rounded-[28px] bg-[var(--bg-cream)] p-5 shadow-2xl sm:max-w-lg sm:p-6"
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
            <optgroup label="National & International Boards">
              {ALL_INDIAN_BOARDS.filter((b) => b.isNational).map((b) => (
                <option key={b.code} value={b.code}>
                  {b.shortName} ({b.state})
                </option>
              ))}
            </optgroup>
            <optgroup label="Indian State & UT Boards">
              {ALL_INDIAN_BOARDS.filter((b) => !b.isNational).map((b) => (
                <option key={b.code} value={b.code}>
                  {b.shortName} ({b.state})
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-extrabold text-[var(--bg-ink)]">
            Learning Language (23 Indian Languages)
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
