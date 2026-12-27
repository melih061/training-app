import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { DIET_OPTIONS } from '../data/nutrition.js';
import { PLAN_TEMPLATES } from '../../../shared/seed-data.js';
import { IconDatabase, IconX } from './Icons.jsx';

const MACRO_FIELDS = [
  { key: 'kcal', label: 'Kalorien', unit: 'kcal', min: 500, max: 8000, step: 50 },
  { key: 'prot', label: 'Protein', unit: 'g', min: 0, max: 500, step: 5 },
  { key: 'carb', label: 'Kohlenhydrate', unit: 'g', min: 0, max: 1200, step: 5 },
  { key: 'fat', label: 'Fett', unit: 'g', min: 0, max: 400, step: 5 },
];

const numOrNull = v => {
  const s = String(v ?? '').trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export default function ProfileSheet({ open, onClose }) {
  const { state, users, updateProfile, applyTemplate, deleteUser, showToast } = useApp();
  const user = state.user;
  const titleId = useId();
  const [form, setForm] = useState(() => toForm(user));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [armedTpl, setArmedTpl] = useState(null);
  const sheetRef = useRef(null);
  const closeRef = useRef(null);
  const prevFocusRef = useRef(null);

  useEffect(() => {
    if (open) {
      prevFocusRef.current = document.activeElement;
      setForm(toForm(user));
      setConfirmDelete(false);
      setArmedTpl(null);
    }
  }, [open, user]);

  /* Focus trap + Escape + restore focus on close */
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = e => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab' || !sheetRef.current) return;
      const focusables = sheetRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const setMacro = (key, value) => setForm(f => ({ ...f, macros: { ...f.macros, [key]: value } }));

  const canDelete = state.canDelete !== undefined ? state.canDelete : (users?.length ?? 1) > 1;

  async function save() {
    const name = form.name.trim();
    if (!name) { showToast('Name darf nicht leer sein', 'err'); return; }

    const start = numOrNull(form.startWeight);
    const goal = numOrNull(form.goalWeight);
    for (const [label, v] of [['Startgewicht', start], ['Zielgewicht', goal]]) {
      if (v !== null && (v < 30 || v > 300)) { showToast(`${label}: 30–300 kg`, 'err'); return; }
    }
    const macros = {};
    for (const f of MACRO_FIELDS) {
      const v = numOrNull(form.macros[f.key]);
      if (v === null || v < f.min || v > f.max) { showToast(`${f.label}: ${f.min}–${f.max}`, 'err'); return; }
      macros[f.key] = Math.round(v);
    }

    const waterL = numOrNull(form.waterL);
    const steps = numOrNull(form.steps);
    const sleepH = numOrNull(form.sleepH);

    setSaving(true);
    const ok = await updateProfile({
      name,
      color: form.color,
      subtitle: form.subtitle.trim(),
      startWeight: start,
      goalWeight: goal,
      macros,
      prefs: {
        diet: form.diet,
        theme: form.theme,
        hideWeight: form.hideWeight,
        habits: {
          waterL: waterL ?? 3.0,
          steps: steps ?? 8000,
          sleepH: sleepH ?? 7.5,
          stepsLabel: form.stepsLabel.trim() || 'Bewegung',
        },
        uiConfig: {
          ...(user.prefs?.uiConfig || {}),
          accentTheme: form.accentTheme === 'neon' ? 'neon' : 'orange',
          compactWorkout: form.compactWorkout,
          hideRir: form.hideRir,
          defaultRestSec: Math.round(numOrNull(form.defaultRestSec) ?? 90),
          trainingDayBonusKcal: Math.round(numOrNull(form.trainingDayBonusKcal) ?? 0),
          weeklyRunKmGoal: Math.round((numOrNull(form.weeklyRunKmGoal) ?? 20) * 10) / 10,
        },
      },
    });
    setSaving(false);
    if (ok) onClose();
  }

  async function pickTemplate(key) {
    if (armedTpl !== key) { setArmedTpl(key); return; }
    const ok = await applyTemplate(key);
    if (ok) { setArmedTpl(null); onClose(); }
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
  const fatVal = numOrNull(form.macros.fat) ?? 60;
  const goalVal = numOrNull(form.goalWeight);
  const lowWarning = (kcalTarget > 0 && kcalTarget < 1200) || fatVal < 30 || (goalVal !== null && goalVal < 45);

  return (
    <div className="sheet-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="sheet-head">
          <h2 id={titleId} className="sheet-title">Profil &amp; Einstellungen</h2>
          <button className="sheet-close" onClick={onClose} ref={closeRef} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <label className="field">
            <span className="field-lbl">Name</span>
            <input className="field-input" value={form.name} maxLength={40} onChange={e => set('name', e.target.value)} />
          </label>

          <label className="field">
            <span className="field-lbl">Untertitel</span>
            <input className="field-input" value={form.subtitle} maxLength={60}
              placeholder="z. B. 4er Split · Ober-/Unterkörper"
              onChange={e => set('subtitle', e.target.value)} />
          </label>

          <div className="field">
            <span className="field-lbl">Erscheinungsbild</span>
            <div className="seg" role="group" aria-label="Farbschema wählen">
              {[
                { key: 'dark', label: 'Dunkel' },
                { key: 'light', label: 'Hell' },
                { key: 'auto', label: 'System' },
              ].map(t => (
                <button
                  key={t.key}
                  type="button"
                  className={`seg-btn${form.theme === t.key ? ' active' : ''}`}
                  onClick={() => set('theme', t.key)}
                  aria-pressed={form.theme === t.key}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-lbl">Akzentfarbe</span>
            <div className="seg" role="group" aria-label="Akzentfarbe wählen">
              {[
                { key: 'orange', label: 'Strava Orange', hex: '#FC4C02' },
                { key: 'neon', label: 'Neon-Grün', hex: '#C8F53B' },
              ].map(a => (
                <button
                  key={a.key}
                  type="button"
                  className={`seg-btn accent-seg-btn${form.accentTheme === a.key ? ' active' : ''}`}
                  onClick={() => set('accentTheme', a.key)}
                  aria-pressed={form.accentTheme === a.key}
                >
                  <span className="accent-dot" style={{ background: a.hex }} aria-hidden="true" />
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sheet-sec">Training-Anzeige</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.compactWorkout}
              onChange={e => set('compactWorkout', e.target.checked)}
              style={{ width: 20, height: 20, accentColor: 'var(--acc)' }}
            />
            <span>Kompakte Übungskarten</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.hideRir}
              onChange={e => set('hideRir', e.target.checked)}
              style={{ width: 20, height: 20, accentColor: 'var(--acc)' }}
            />
            <span>RIR-Spalte ausblenden</span>
          </label>
          <div className="field">
            <span className="field-lbl">Standard-Pausenzeit</span>
            <div className="mini-seg" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)' }} role="group" aria-label="Standard-Pausenzeit">
              {[60, 90, 120, 150, 180].map(sec => (
                <button
                  key={sec}
                  type="button"
                  className={Number(form.defaultRestSec) === sec ? 'acc on' : ''}
                  style={{ padding: '0 4px', fontSize: 12 }}
                  onClick={() => set('defaultRestSec', sec)}
                  aria-pressed={Number(form.defaultRestSec) === sec}
                >
                  {sec} s
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span className="field-lbl">Lauf-Wochenziel (km)</span>
            <input className="field-input" type="number" inputMode="decimal" step="1" min="0" max="300"
              value={form.weeklyRunKmGoal} onChange={e => set('weeklyRunKmGoal', e.target.value)} />
          </label>

          <div className="sheet-sec">Körpergewicht</div>
          <div className="field-row">
            <label className="field">
              <span className="field-lbl">Startgewicht (kg)</span>
              <input className="field-input" type="number" inputMode="decimal" step="0.1" min="30" max="300"
                placeholder="—" value={form.startWeight} onChange={e => set('startWeight', e.target.value)} />
            </label>
            <label className="field">
              <span className="field-lbl">Zielgewicht (kg)</span>
              <input className="field-input" type="number" inputMode="decimal" step="0.1" min="30" max="300"
                placeholder="—" value={form.goalWeight} onChange={e => set('goalWeight', e.target.value)} />
            </label>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.hideWeight}
              onChange={e => set('hideWeight', e.target.checked)}
              style={{ width: 20, height: 20, accentColor: 'var(--acc)' }}
            />
            <span>Körpergewicht auf Übersicht &amp; Fortschritt ausblenden</span>
          </label>

          <div className="sheet-sec">Ernährung &amp; Makros</div>
          <label className="field">
            <span className="field-lbl">Ernährungsweise (Filter für Rezepte)</span>
            <select className="field-select" value={form.diet} onChange={e => set('diet', e.target.value)}>
              {DIET_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <div className="field-row">
            {MACRO_FIELDS.map(f => (
              <label key={f.key} className="field">
                <span className="field-lbl">{f.label} ({f.unit})</span>
                <input className="field-input" type="number" inputMode="numeric"
                  step={f.step} min={f.min} max={f.max} value={form.macros[f.key]}
                  onChange={e => setMacro(f.key, e.target.value)} />
              </label>
            ))}
          </div>
          <div className="card-meta">
            Makros ergeben <strong className="num" style={{ color: 'var(--ink-1)' }}>{Math.round(kcalFromMacros)} kcal</strong>
            {kcalGap === 0 ? ' — passt genau.' : ` (${kcalGap > 0 ? '+' : ''}${kcalGap} kcal zum Ziel).`}
          </div>
          <div className="field">
            <span className="field-lbl">Trainingstag-Bonus (Carb Cycling)</span>
            <div className="mini-seg" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }} role="group" aria-label="Trainingstag Kalorienbonus">
              {[0, 150, 250, 350].map(b => (
                <button
                  key={b}
                  type="button"
                  className={Number(form.trainingDayBonusKcal) === b ? 'acc on' : ''}
                  style={{ padding: '0 4px', fontSize: 12 }}
                  onClick={() => set('trainingDayBonusKcal', b)}
                  aria-pressed={Number(form.trainingDayBonusKcal) === b}
                >
                  {b === 0 ? 'Aus' : `+${b}`}
                </button>
              ))}
            </div>
          </div>
          {lowWarning && (
            <div className="notice-warn" role="status">
              Hinweis: Sehr niedrige Kalorien-, Fett- oder Gewichtsziele sollten immer ärztlich oder ernährungstherapeutisch begleitet werden.
            </div>
          )}

          <div className="sheet-sec">Tages-Basics anpassen</div>
          <div className="field-row">
            <label className="field">
              <span className="field-lbl">Wasserziel (Liter)</span>
              <input className="field-input" type="number" inputMode="decimal" step="0.1" min="0.5" max="8"
                value={form.waterL} onChange={e => set('waterL', e.target.value)} />
            </label>
            <label className="field">
              <span className="field-lbl">Schlafziel (Stunden)</span>
              <input className="field-input" type="number" inputMode="decimal" step="0.5" min="4" max="14"
                value={form.sleepH} onChange={e => set('sleepH', e.target.value)} />
            </label>
          </div>
          <div className="field-row">
            <label className="field">
              <span className="field-lbl">Bewegungs-Label</span>
              <input className="field-input" value={form.stepsLabel} maxLength={30}
                placeholder="z. B. Bewegung / Schritte" onChange={e => set('stepsLabel', e.target.value)} />
            </label>
            <label className="field">
              <span className="field-lbl">Schritteziel</span>
              <input className="field-input" type="number" inputMode="numeric" step="500" min="0" max="50000"
                value={form.steps} onChange={e => set('steps', e.target.value)} />
            </label>
          </div>

          <div className="sheet-sec">Trainingsplan-Vorlage laden</div>
          <div className="card-meta">Ersetzt nur den Plan &amp; Wochenplan — alle bisherigen Trainingslogs bleiben erhalten.</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {PLAN_TEMPLATES.map(tpl => (
              <button
                key={tpl.key}
                type="button"
                className={`btn-secondary${armedTpl === tpl.key ? ' armed' : ''}`}
                style={{ justifyContent: 'space-between', padding: '10px 12px', height: 'auto', textAlign: 'left',
                  borderColor: armedTpl === tpl.key ? 'var(--acc)' : undefined }}
                onClick={() => pickTemplate(tpl.key)}
              >
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--ink-1)' }}>{tpl.name}</div>
                  <div className="card-meta">{tpl.description}</div>
                </div>
                <span className="pill ok" style={{ flexShrink: 0 }}>
                  {armedTpl === tpl.key ? 'Bestätigen' : 'Laden'}
                </span>
              </button>
            ))}
          </div>

          <div className="sheet-sec">Datenbank</div>
          <div className="db-info-card">
            <div className="db-info-head">
              <span className="db-info-ico" aria-hidden="true">
                <IconDatabase width={16} height={16} strokeWidth={1.9} />
              </span>
              <div className="db-info-title-wrap">
                <div className="db-info-title">
                  {state.dbInfo?.engine || 'SQLite'}
                  <span className="db-info-ver num">v{state.dbInfo?.schemaVersion || 2}</span>
                </div>
                <div className="card-meta">Lokaler Speicher synchronisiert</div>
              </div>
            </div>
            <div className="db-info-stats num">
              <div><strong>{state.sessions?.length || 0}</strong><span>Einheiten</span></div>
              <div><strong>{state.activities?.length || 0}</strong><span>Läufe</span></div>
              <div><strong>{state.savedMeals?.length || 0}</strong><span>Vorlagen</span></div>
            </div>
          </div>

          <div className="sheet-sec">Profil löschen</div>
          <div className="card-meta">
            Löscht dieses Profil samt Plan, Logs, Gewichten und Sessions unwiderruflich.
          </div>
          <button
            className={`btn-danger${confirmDelete ? ' armed' : ''}`}
            onClick={remove}
            disabled={!canDelete}
          >
            {!canDelete ? 'Letztes Profil bleibt bestehen'
              : confirmDelete ? `„${user.name}" endgültig löschen` : 'Profil löschen'}
          </button>
        </div>

        <div className="sheet-foot">
          <button className="btn-secondary" onClick={onClose}>Abbrechen</button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Speichert…' : 'Speichern'}
          </button>
        </div>
      </div>
    </div>
  );
}

function toForm(user) {
  const h = user.prefs?.habits || {};
  const u = user.prefs?.uiConfig || {};
  return {
    name: user.name ?? '',
    subtitle: user.subtitle ?? '',
    color: user.color ?? '#FC4C02',
    startWeight: user.startWeight ?? '',
    goalWeight: user.goalWeight ?? '',
    hideWeight: Boolean(user.prefs?.hideWeight),
    diet: user.prefs?.diet ?? 'alle',
    theme: user.prefs?.theme ?? 'dark',
    accentTheme: u.accentTheme === 'neon' ? 'neon' : 'orange',
    compactWorkout: Boolean(u.compactWorkout),
    hideRir: Boolean(u.hideRir),
    defaultRestSec: u.defaultRestSec ?? 90,
    trainingDayBonusKcal: u.trainingDayBonusKcal ?? 0,
    weeklyRunKmGoal: u.weeklyRunKmGoal ?? 20,
    waterL: h.waterL ?? 3.0,
    steps: h.steps ?? 8000,
    sleepH: h.sleepH ?? 7.5,
    stepsLabel: h.stepsLabel ?? 'Bewegung',
    macros: {
      kcal: user.macros?.kcal ?? 2200,
      prot: user.macros?.prot ?? 165,
      carb: user.macros?.carb ?? 240,
      fat: user.macros?.fat ?? 65,
    },
  };
}
