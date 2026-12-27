import { useId, useState } from 'react';
import { MUSCLE_GROUPS, inferMuscle } from '../../../shared/muscles.js';
import { IconArrowDown, IconArrowUp, IconTrash } from './Icons.jsx';

const MODES = [
  { value: 'external', label: 'Gewicht + Wdh' },
  { value: 'bodyweight_plus', label: 'Körpergewicht (+ Zusatz)' },
  { value: 'unilateral', label: 'Einseitig (je Seite)' },
  { value: 'time_sec', label: 'Zeit / Halten (Sek.)' },
];

export default function ExerciseEditRow({ ex, index, total, autoFocus, onSave, onDelete, onMove, onError }) {
  const uid = useId();
  const [name, setName] = useState(ex.name);
  const [sets, setSets] = useState(ex.sets);
  const [reps, setReps] = useState(ex.reps);
  const [muscle, setMuscle] = useState(ex.muscle || '');
  const [mode, setMode] = useState(ex.mode || 'external');
  const [stepKg, setStepKg] = useState(ex.stepKg ?? '');
  const [restSec, setRestSec] = useState(ex.restSec ?? '');
  const [superset, setSuperset] = useState(ex.superset || '');
  const [tip, setTip] = useState(ex.tip || '');
  const [armed, setArmed] = useState(false);

  const inferred = inferMuscle(name);

  function commit() {
    const trimmed = name.trim();
    if (!trimmed) {
      onError?.('Übungsname darf nicht leer sein');
      return;
    }
    const cleanSets = String(Math.max(1, Math.min(20, parseInt(sets, 10) || 3)));
    const next = {
      ...ex,
      name: trimmed,
      sets: cleanSets,
      reps: reps.trim() || '8–12',
      muscle,
      mode,
      tip: tip.trim(),
    };
    if (stepKg !== '' && Number(stepKg) > 0) next.stepKg = Number(stepKg);
    else delete next.stepKg;
    if (restSec !== '' && Number(restSec) >= 30) next.restSec = Math.round(Number(restSec));
    else delete next.restSec;
    if (superset) next.superset = superset;
    else delete next.superset;
    onSave(next);
  }

  function handleDelete() {
    if (!armed) { setArmed(true); return; }
    onDelete();
  }

  return (
    <div className="ed-card">
      <div className="ed-acts">
        <span className="card-meta" style={{ fontWeight: 600 }}>Übung {index + 1}</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button" className="btn-secondary" style={{ minWidth: 44, padding: 0 }}
            disabled={index === 0} onClick={() => onMove(-1)}
            aria-label={`${name || 'Übung'} nach oben verschieben`}
          >
            <IconArrowUp width={16} height={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <button
            type="button" className="btn-secondary" style={{ minWidth: 44, padding: 0 }}
            disabled={index === total - 1} onClick={() => onMove(1)}
            aria-label={`${name || 'Übung'} nach unten verschieben`}
          >
            <IconArrowDown width={16} height={16} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <button
            type="button" className={`btn-danger${armed ? ' armed' : ''}`}
            onClick={handleDelete} onBlur={() => setArmed(false)}
            aria-label={armed ? `${name || 'Übung'} endgültig löschen` : `${name || 'Übung'} löschen`}
          >
            <IconTrash width={15} height={15} strokeWidth={1.8} aria-hidden="true" />
            {armed ? 'Sicher?' : ''}
          </button>
        </div>
      </div>

      <label className="field" htmlFor={`${uid}-name`}>
        <span className="field-lbl">Name</span>
        <input id={`${uid}-name`} className="field-input" autoFocus={autoFocus} maxLength={40}
          value={name} onChange={e => setName(e.target.value)} placeholder="z. B. Schrägbankdrücken KH" />
      </label>

      <div className="ed-grid">
        <label className="field" htmlFor={`${uid}-sets`}>
          <span className="field-lbl">Arbeitssätze (1–20)</span>
          <input id={`${uid}-sets`} className="field-input" type="number" inputMode="numeric" min="1" max="20"
            value={sets} onChange={e => setSets(e.target.value)} />
        </label>
        <label className="field" htmlFor={`${uid}-reps`}>
          <span className="field-lbl">Wdh / Ziel</span>
          <input id={`${uid}-reps`} className="field-input" maxLength={30}
            value={reps} onChange={e => setReps(e.target.value)} placeholder="8–12" />
        </label>
      </div>

      <div className="ed-grid">
        <label className="field" htmlFor={`${uid}-muscle`}>
          <span className="field-lbl">Muskelgruppe</span>
          <select id={`${uid}-muscle`} className="field-select" value={muscle} onChange={e => setMuscle(e.target.value)}>
            <option value="">Automatisch ({inferred})</option>
            {MUSCLE_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="field" htmlFor={`${uid}-mode`}>
          <span className="field-lbl">Tracking-Modus</span>
          <select id={`${uid}-mode`} className="field-select" value={mode} onChange={e => setMode(e.target.value)}>
            {MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </label>
      </div>

      <div className="ed-grid">
        <label className="field" htmlFor={`${uid}-step`}>
          <span className="field-lbl">Gewichtsschritt (kg)</span>
          <input id={`${uid}-step`} className="field-input" type="number" inputMode="decimal" step="0.5" min="0.5" max="10"
            placeholder="Auto (1 / 2,5)" value={stepKg} onChange={e => setStepKg(e.target.value)} />
        </label>
        <label className="field" htmlFor={`${uid}-rest`}>
          <span className="field-lbl">Pause (Sek.)</span>
          <input id={`${uid}-rest`} className="field-input" type="number" inputMode="numeric" step="15" min="30" max="360"
            placeholder="Auto" value={restSec} onChange={e => setRestSec(e.target.value)} />
        </label>
      </div>

      <label className="field" htmlFor={`${uid}-ss`}>
        <span className="field-lbl">Supersatz-Gruppe (optional)</span>
        <select id={`${uid}-ss`} className="field-select" value={superset} onChange={e => setSuperset(e.target.value)}>
          <option value="">Kein Supersatz</option>
          <option value="A">Gruppe A (z. B. A1 + A2)</option>
          <option value="B">Gruppe B (z. B. B1 + B2)</option>
          <option value="C">Gruppe C (z. B. C1 + C2)</option>
          <option value="D">Gruppe D (z. B. D1 + D2)</option>
        </select>
      </label>

      <label className="field" htmlFor={`${uid}-tip`}>
        <span className="field-lbl">Technik-Hinweis</span>
        <textarea id={`${uid}-tip`} className="log-note" rows={2} value={tip}
          onChange={e => setTip(e.target.value)} placeholder="Optionaler Hinweis zur Ausführung…" />
      </label>

      <button type="button" className="btn-primary" onClick={commit}>Änderungen speichern</button>
    </div>
  );
}
