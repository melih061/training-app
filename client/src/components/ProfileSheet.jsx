import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';

const PALETTE = ['#C8FF00', '#FF2D87', '#3B9EFF', '#39D353', '#BF5AF2', '#FF9F0A', '#32ADE6'];

const MACRO_FIELDS = [
  { key: 'kcal', label: 'Kalorien', unit: 'kcal', min: 500, max: 8000, step: 50 },
  { key: 'prot', label: 'Protein', unit: 'g', min: 0, max: 500, step: 5 },
  { key: 'carb', label: 'Kohlenhydrate', unit: 'g', min: 0, max: 1200, step: 5 },
  { key: 'fat', label: 'Fette', unit: 'g', min: 0, max: 400, step: 5 },
];

const numOrNull = v => {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/* Everything about the profile lived in the API but had no UI: macros, start and
   goal weight, name, colour. This sheet is the only place they can be changed. */
export default function ProfileSheet({ open, onClose }) {
  const { state, users, updateProfile, deleteUser, showToast } = useApp();
  const user = state.user;
  const [form, setForm] = useState(() => toForm(user));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => { if (open) { setForm(toForm(user)); setConfirmDelete(false); } }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const setMacro = (key, value) => setForm(f => ({ ...f, macros: { ...f.macros, [key]: value } }));

  async function save() {
    const name = form.name.trim();
    if (!name) { showToast('Name darf nicht leer sein'); return; }

    const start = numOrNull(form.startWeight);
    const goal = numOrNull(form.goalWeight);
    for (const [label, v] of [['Startgewicht', start], ['Zielgewicht', goal]]) {
      if (v !== null && (v < 30 || v > 300)) { showToast(`${label}: 30–300 kg`); return; }
    }
    const macros = {};
    for (const f of MACRO_FIELDS) {
      const v = numOrNull(form.macros[f.key]);
      if (v === null || v < f.min || v > f.max) { showToast(`${f.label}: ${f.min}–${f.max}`); return; }
      macros[f.key] = Math.round(v);
    }

    setSaving(true);
    const ok = await updateProfile({
      name,
      color: form.color,
      subtitle: form.subtitle.trim(),
      startWeight: start,
      goalWeight: goal,
      macros,
    });
    setSaving(false);
    if (ok) onClose();
  }

  async function remove() {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    const ok = await deleteUser(user.id);
    if (ok) onClose();
  }

  const kcalFromMacros = MACRO_FIELDS.reduce((a, f) => {
    const v = numOrNull(form.macros[f.key]) ?? 0;
    return a + (f.key === 'prot' || f.key === 'carb' ? v * 4 : f.key === 'fat' ? v * 9 : 0);
  }, 0);
  const kcalTarget = numOrNull(form.macros.kcal) ?? 0;
  const kcalGap = Math.round(kcalFromMacros - kcalTarget);

  return (
    <div className="sheet-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Profil bearbeiten">
        <div className="sheet-head">
          <div className="sheet-title">Profil</div>
          <button className="sheet-close" onClick={onClose} ref={closeRef} aria-label="Schließen">✕</button>
        </div>

        <div className="sheet-body">
          <label className="field">
            <span className="field-lbl">Name</span>
            <input className="ed-input" value={form.name} maxLength={40}
              onChange={e => set('name', e.target.value)} />
          </label>

          <label className="field">
            <span className="field-lbl">Untertitel</span>
            <input className="ed-input" value={form.subtitle} maxLength={60}
              placeholder="z. B. 4er Split · Body Recomp"
              onChange={e => set('subtitle', e.target.value)} />
          </label>

          <div className="field">
            <span className="field-lbl">Akzentfarbe</span>
            <div className="swatches">
              {PALETTE.map(c => (
                <button key={c} type="button" className={`swatch${form.color === c ? ' active' : ''}`}
                  style={{ '--sw': c }} onClick={() => set('color', c)}
                  aria-label={`Farbe ${c}`} aria-pressed={form.color === c} />
              ))}
            </div>
          </div>

          <div className="field-row">
            <label className="field">
              <span className="field-lbl">Startgewicht (kg)</span>
              <input className="ed-input" type="number" inputMode="decimal" step="0.1" min="30" max="300"
                placeholder="—" value={form.startWeight} onChange={e => set('startWeight', e.target.value)} />
            </label>
            <label className="field">
              <span className="field-lbl">Zielgewicht (kg)</span>
              <input className="ed-input" type="number" inputMode="decimal" step="0.1" min="30" max="300"
                placeholder="—" value={form.goalWeight} onChange={e => set('goalWeight', e.target.value)} />
            </label>
          </div>

          <div className="sheet-sec">Tages-Makros</div>
          <div className="macro-fields">
            {MACRO_FIELDS.map(f => (
              <label key={f.key} className="field">
                <span className="field-lbl">{f.label} ({f.unit})</span>
                <input className="ed-input" type="number" inputMode="numeric"
                  step={f.step} min={f.min} max={f.max} value={form.macros[f.key]}
                  onChange={e => setMacro(f.key, e.target.value)} />
              </label>
            ))}
          </div>
          <div className={`macro-check${Math.abs(kcalGap) > 100 ? ' warn' : ''}`}>
            Makros ergeben {Math.round(kcalFromMacros)} kcal
            {kcalGap === 0 ? ' — passt genau zum Ziel.'
              : ` — ${Math.abs(kcalGap)} kcal ${kcalGap > 0 ? 'über' : 'unter'} deinem Ziel.`}
          </div>

          <div className="sheet-sec">Profil löschen</div>
          <div className="sheet-copy">
            Löscht dieses Profil samt Plan, Logs, Gewichten und Sessions. Das lässt sich nicht rückgängig machen.
          </div>
          <button className={`ed-del sheet-delete${confirmDelete ? ' armed' : ''}`}
            onClick={remove} disabled={users?.length <= 1}>
            {users?.length <= 1 ? 'Letztes Profil bleibt bestehen'
              : confirmDelete ? `„${user.name}" endgültig löschen` : 'Profil löschen'}
          </button>
        </div>

        <div className="sheet-foot">
          <button className="data-btn" onClick={onClose}>Abbrechen</button>
          <button className="data-btn primary" onClick={save} disabled={saving}>
            {saving ? 'Speichert…' : 'Speichern'}
          </button>
        </div>
      </div>
    </div>
  );
}

function toForm(user) {
  return {
    name: user.name ?? '',
    subtitle: user.subtitle ?? '',
    color: user.color ?? '#C8FF00',
    startWeight: user.startWeight ?? '',
    goalWeight: user.goalWeight ?? '',
    macros: {
      kcal: user.macros?.kcal ?? 2000,
      prot: user.macros?.prot ?? 150,
      carb: user.macros?.carb ?? 200,
      fat: user.macros?.fat ?? 60,
    },
  };
}
