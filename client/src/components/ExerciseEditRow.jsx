import { useEffect, useRef, useState } from 'react';

/* delete needs two taps within 2.5s — no accidental loss */
function useArmed() {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  const trigger = onConfirm => {
    if (armed) { setArmed(false); clearTimeout(timer.current); onConfirm(); return; }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), 2500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [armed, trigger];
}

/* Kept in sync with MUSCLE_GROUPS in server/muscles.js. Blank means "let the
   server infer it from the exercise name". */
const MUSCLE_GROUPS = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Gesäß', 'Bauch', 'Waden', 'Sonstige'];

export default function ExerciseEditRow({ day, ex, index, isLast, onSave, onDelete, onMove }) {
  const [name, setName] = useState(ex.name);
  const [sets, setSets] = useState(ex.sets);
  const [reps, setReps] = useState(ex.reps);
  const [tip, setTip] = useState(ex.tip || '');
  const [muscle, setMuscle] = useState(ex.muscle || '');
  const [armed, triggerDelete] = useArmed();

  useEffect(() => {
    setName(ex.name); setSets(ex.sets); setReps(ex.reps);
    setTip(ex.tip || ''); setMuscle(ex.muscle || '');
  }, [ex]);

  function save() {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    onSave({
      name: trimmedName,
      sets: String(Math.min(10, Math.max(1, parseInt(sets) || 3))),
      reps: reps.trim() || '8–12',
      tip: tip.trim(),
      muscle,
    });
  }

  return (
    <div className="ex-card" style={{ '--c': day.color }}>
      <div className="edit-form">
        <div className="edit-top">
          <span className="ex-num">{String(index + 1).padStart(2, '0')}</span>
          <input className="ed-input ed-name" value={name} onChange={e => setName(e.target.value)} placeholder="Übungsname" />
          <button className="ed-move" onClick={() => onMove(-1)} disabled={index === 0}>↑</button>
          <button className="ed-move" onClick={() => onMove(1)} disabled={isLast}>↓</button>
        </div>
        <div className="ed-grid">
          <div>
            <div className="step-lbl">Sätze</div>
            <input className="ed-input" type="number" inputMode="numeric" min={1} max={10} value={sets} onChange={e => setSets(e.target.value)} />
          </div>
          <div>
            <div className="step-lbl">Wdh</div>
            <input className="ed-input" value={reps} onChange={e => setReps(e.target.value)} placeholder="8–12" />
          </div>
        </div>
        <div>
          <div className="step-lbl">Muskelgruppe (für Volumen-Analyse)</div>
          <select className="str-select" value={muscle} onChange={e => setMuscle(e.target.value)}>
            <option value="">Automatisch erkennen</option>
            {MUSCLE_GROUPS.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <div className="step-lbl">Coach-Tipp</div>
          <textarea className="ed-input ed-tip" value={tip} onChange={e => setTip(e.target.value)} placeholder="Ausführungshinweise..." />
        </div>
        <div className="ed-row">
          <button className="ed-save" onClick={save}>Speichern</button>
          <button className={`ed-del${armed ? ' armed' : ''}`} onClick={() => triggerDelete(onDelete)}>
            {armed ? 'Sicher?' : 'Löschen'}
          </button>
        </div>
      </div>
    </div>
  );
}
