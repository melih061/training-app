import { useState } from 'react';
import { useApp } from '../../state/AppState.jsx';
import { fmtLong, fmtNum } from '../../util.js';
import CalendarView from '../CalendarView.jsx';
import { IconEdit, IconTrash } from '../Icons.jsx';

export default function HistoryTab({ data, workouts, userId, plan }) {
  const { updateLogSet, deleteLogSet } = useApp();
  const [editing, setEditing] = useState(null); // { id, kg, reps, setType, rir }

  const list = workouts?.workouts || [];
  const prs = (data?.prs || []).filter(p => !p.isFirst).slice(0, 10);

  async function saveEdit() {
    if (!editing?.id) return;
    const ok = await updateLogSet(editing.id, {
      kg: Number(editing.kg) || 0,
      reps: Math.round(Number(editing.reps) || 0),
      setType: editing.setType,
      rir: editing.rir,
    });
    if (ok) setEditing(null);
  }

  async function removeEdit() {
    if (!editing?.id) return;
    const ok = await deleteLogSet(editing.id);
    if (ok) setEditing(null);
  }

  return (
    <div className="desk-2">
      <div className="stack">
        <CalendarView userId={userId} plan={plan} />

        {/* PR Timeline */}
        {prs.length > 0 && (
          <section className="list">
            <div style={{ padding: '10px 14px 4px' }}>
              <h2 className="card-title">Letzte Bestwerte (PRs)</h2>
            </div>
            {prs.map((p, i) => (
              <div key={`${p.date}-${p.exerciseId}-${i}`} className="list-row">
                <div>
                  <div className="row-title">{p.name}</div>
                  <div className="row-sub">
                    {fmtLong(p.date)}{p.set ? ` · ${p.set.kg} kg × ${p.set.reps}` : ''}
                  </div>
                </div>
                <span className="pill warn num">
                  {p.value} {p.unit}
                  {p.delta > 0 ? ` (+${p.delta})` : ''}
                </span>
              </div>
            ))}
          </section>
        )}
      </div>

      <div className="stack">
        <div className="sec-head" style={{ marginBottom: 0 }}>
          <h2 className="sec-h2">Trainingsverlauf</h2>
          <span className="card-meta">Satz antippen zum Korrigieren</span>
        </div>

        {/* Inline Editor for historical typo corrections */}
        {editing && (
          <div className="set-editor" role="region" aria-label="Historischen Satz bearbeiten">
            <div className="card-meta" style={{ fontWeight: 600, color: 'var(--ink-1)' }}>
              Satz bearbeiten ({editing.exName} · {fmtLong(editing.date)})
            </div>
            <div className="set-editor-row">
              <label className="field">
                <span className="field-lbl">Gewicht (kg)</span>
                <input className="field-input" type="number" inputMode="decimal" step="0.5" min="0" max="1000"
                  value={editing.kg} onChange={e => setEditing(s => ({ ...s, kg: e.target.value }))} />
              </label>
              <label className="field">
                <span className="field-lbl">Wiederholungen</span>
                <input className="field-input" type="number" inputMode="numeric" step="1" min="0" max="1000"
                  value={editing.reps} onChange={e => setEditing(s => ({ ...s, reps: e.target.value }))} />
              </label>
            </div>
            <div className="set-editor-acts">
              <button type="button" className="btn-danger" onClick={removeEdit}>
                <IconTrash width={15} height={15} strokeWidth={1.8} aria-hidden="true" /> Löschen
              </button>
              <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Abbrechen</button>
              <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={saveEdit}>Speichern</button>
            </div>
          </div>
        )}

        {!list.length ? (
          <div className="card card-meta">Noch keine Trainings geloggt.</div>
        ) : (
          list.map(w => (
            <article key={`${w.date}-${w.dayId}`} className="card">
              <div className="card-head" style={{ marginBottom: 6 }}>
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-1)' }}>{w.dayName}</h3>
                  <div className="card-meta">
                    {fmtLong(w.date)} · {w.sets} Sätze · {fmtNum(w.volume)} kg{w.minutes ? ` · ${w.minutes} Min` : ''}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {w.exercises.map(ex => (
                  <div key={ex.exerciseId} style={{ borderTop: '1px solid var(--line)', paddingTop: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                      <span style={{ fontWeight: 500, color: 'var(--ink-1)' }}>{ex.name}</span>
                      {ex.e1rm && <span className="card-meta num">e1RM {ex.e1rm} kg</span>}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {ex.sets.map((s, idx) => (
                        <button
                          key={s.id ?? idx}
                          type="button"
                          className="cal-chip num"
                          style={{
                            minHeight: 32, display: 'inline-flex', alignItems: 'center', gap: 5,
                            opacity: s.setType === 'warmup' ? 0.65 : 1,
                            borderStyle: s.setType === 'warmup' ? 'dashed' : 'solid',
                          }}
                          disabled={!s.id}
                          onClick={() => s.id && setEditing({
                            id: s.id, kg: s.kg, reps: s.reps,
                            setType: s.setType || 'working', rir: s.rir ?? null,
                            exName: ex.name, date: w.date,
                          })}
                          aria-label={`Satz ${s.kg} kg mal ${s.reps} bearbeiten`}
                        >
                          {s.setType === 'warmup' ? 'W: ' : ''}
                          {s.kg > 0 ? `${s.kg}×` : ''}{s.reps}{ex.mode === 'time_sec' ? 's' : ''}
                          {s.id && <IconEdit width={11} height={11} strokeWidth={1.8} aria-hidden="true" />}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
