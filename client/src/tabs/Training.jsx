import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api } from '../api.js';
import { sessionVolume, fmtNum } from '../util.js';
import ExerciseCard from '../components/ExerciseCard.jsx';
import ExerciseEditRow from '../components/ExerciseEditRow.jsx';

export default function Training({
  selectedDayId, setSelectedDayId, expandedExId, setExpandedExId,
  editMode, setEditMode, workout, timer, startWorkout, finishWorkout,
}) {
  const { userId, state, savePlan, addSession, showToast } = useApp();
  const { plan, logs, today } = state;
  const day = plan.find(d => d.id === selectedDayId) || plan[0];
  const [restState, setRestState] = useState({ exId: null, until: 0 });
  const [resetArmed, setResetArmed] = useState(false);
  const resetTimer = useRef(null);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  if (!day) {
    return <section className="pane"><div className="card card-pad">Kein Plan vorhanden.</div></section>;
  }

  const isActiveWorkout = workout.active && workout.dayId === day.id;
  const todaySession = sessionVolume(logs, plan, day.id, today);

  function recalc(days, dayId) {
    const d = days.find(x => x.id === dayId);
    if (!d) return;
    d.sets = d.exercises.reduce((a, e) => a + (parseInt(e.sets) || 0), 0);
    d.mins = Math.max(20, Math.round(d.sets * 2.5));
  }

  function updateExercise(exId, fields) {
    const days = structuredClone(plan);
    const d = days.find(x => x.id === day.id);
    const ex = d.exercises.find(e => e.id === exId);
    Object.assign(ex, fields);
    recalc(days, day.id);
    savePlan(days);
  }

  function deleteExercise(exId) {
    const days = structuredClone(plan);
    const d = days.find(x => x.id === day.id);
    d.exercises = d.exercises.filter(e => e.id !== exId);
    recalc(days, day.id);
    savePlan(days);
  }

  function moveExercise(exId, dir) {
    const days = structuredClone(plan);
    const d = days.find(x => x.id === day.id);
    const i = d.exercises.findIndex(e => e.id === exId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= d.exercises.length) return;
    [d.exercises[i], d.exercises[j]] = [d.exercises[j], d.exercises[i]];
    savePlan(days);
  }

  function addExercise() {
    const days = structuredClone(plan);
    const d = days.find(x => x.id === day.id);
    const ex = { id: 'x' + Date.now().toString(36), name: '', sets: '3', reps: '8–12', tip: '' };
    d.exercises.push(ex);
    recalc(days, day.id);
    savePlan(days);
  }

  async function resetDay() {
    if (!resetArmed) {
      setResetArmed(true);
      resetTimer.current = setTimeout(() => setResetArmed(false), 2500);
      return;
    }
    setResetArmed(false);
    const { defaults } = await api.planDefaults(userId);
    const def = defaults.find(d => d.id === day.id);
    if (!def) { showToast('Kein Standard für diesen Tag'); return; }
    const days = structuredClone(plan);
    const i = days.findIndex(d => d.id === day.id);
    days[i] = structuredClone(def);
    savePlan(days);
  }

  async function handleFinish() {
    const data = sessionVolume(logs, plan, day.id, today);
    // used to fail silently — tapping "Workout beenden" simply did nothing
    if (!data.sets) { showToast('Noch kein Satz geloggt'); return; }
    const completed = day.exercises.reduce((a, ex) => {
      const setsTarget = parseInt(ex.sets) || 0;
      const sess = logs[day.id]?.[ex.id]?.history.find(h => h.date === today);
      return a + Math.min(setsTarget, sess ? sess.sets.length : 0);
    }, 0);
    const planned = day.exercises.reduce((a, ex) => a + (parseInt(ex.sets) || 0), 0);
    const elapsedMs = timer.running ? Date.now() - timer.start : timer.elapsed;
    const minutes = Math.max(1, Math.round(elapsedMs / 60000));
    await addSession({ dayId: day.id, sets: data.sets, planned, completed, volume: data.vol, minutes });
    finishWorkout({ dayId: day.id, day: day.name, sets: data.sets, planned, completed, vol: data.vol, minutes });
  }

  return (
    <section className="pane">
      <div className="day-selector sg">
        {plan.map(d => (
          <button key={d.id} className={`day-btn${day.id === d.id ? ' active' : ''}`}
            style={{ '--day-c': d.color }} onClick={() => setSelectedDayId(d.id)}>
            <div className="day-btn-abbr">{d.abbr}</div>
            <div className="day-btn-name">{d.name}</div>
          </button>
        ))}
      </div>

      <div className="workout-hdr" style={{ '--day-color': day.color }}>
        <div className="wh-row">
          <div className="wh-name">{day.name}</div>
          <button className={`plan-edit-btn${editMode ? ' active' : ''}`}
            onClick={() => { setEditMode(!editMode); setExpandedExId(null); }}>
            {editMode ? '✓ Fertig' : '✎ Bearbeiten'}
          </button>
        </div>
        <div className="wh-focus">{day.focus}</div>
        <div className="wh-stats">
          <div className="whs"><div className="whs-val">{day.sets}</div><div className="whs-lbl">Sätze</div></div>
          <div className="wh-divider" />
          <div className="whs"><div className="whs-val">~{day.mins}</div><div className="whs-lbl">Minuten</div></div>
          <div className="wh-divider" />
          <div className="whs"><div className="whs-val">{day.exercises.length}</div><div className="whs-lbl">Übungen</div></div>
        </div>
        {todaySession.sets > 0 && (
          <div className="wh-today">
            Heute: <b>{todaySession.sets} {todaySession.sets === 1 ? 'Satz' : 'Sätze'}</b> · <b>{fmtNum(todaySession.vol)} kg</b> Volumen
          </div>
        )}
        {/* only one of the two is the obvious next action, so only one is primary */}
        <div className="workout-actions">
          <button className={`finish-btn${isActiveWorkout ? ' running' : ' primary'}`}
            onClick={() => startWorkout(day.id)} disabled={isActiveWorkout}>
            {isActiveWorkout ? '● Läuft' : 'Workout starten'}
          </button>
          <button className={`finish-btn${isActiveWorkout || todaySession.sets > 0 ? ' primary' : ''}`}
            onClick={handleFinish}>
            Workout beenden
          </button>
        </div>
      </div>

      {workout.summary && workout.summary.dayId === day.id && (
        <div className="summary-card">
          <div className="summary-title">{workout.summary.day} abgeschlossen</div>
          <div className="summary-sub">
            {workout.summary.planned ? Math.round(workout.summary.completed / workout.summary.planned * 100) : 0}% vom Plan erledigt. Wichtig ist jetzt: kurz notieren, essen, schlafen.
          </div>
          <div className="summary-grid">
            <div className="summary-stat"><div className="summary-val">{workout.summary.sets}</div><div className="summary-lbl">Sätze</div></div>
            <div className="summary-stat"><div className="summary-val">{fmtNum(workout.summary.vol)}</div><div className="summary-lbl">Volumen</div></div>
            <div className="summary-stat"><div className="summary-val">{workout.summary.minutes}</div><div className="summary-lbl">Min</div></div>
          </div>
        </div>
      )}

      {editMode ? (
        <>
          <div className="ex-list">
            {day.exercises.map((ex, i) => (
              <ExerciseEditRow key={ex.id} day={day} ex={ex} index={i} isLast={i === day.exercises.length - 1}
                onSave={fields => updateExercise(ex.id, fields)}
                onDelete={() => deleteExercise(ex.id)}
                onMove={dir => moveExercise(ex.id, dir)} />
            ))}
          </div>
          <button className="add-ex-btn" onClick={addExercise}>＋ Übung hinzufügen</button>
          <button className={`reset-day-btn${resetArmed ? ' armed' : ''}`} onClick={resetDay}>
            {resetArmed ? 'Sicher? Nochmal tippen' : 'Tag auf Standard zurücksetzen'}
          </button>
        </>
      ) : (
        <div className="ex-list">
          {day.exercises.map((ex, i) => (
            <ExerciseCard key={ex.id} day={day} ex={ex} index={i} logs={logs} today={today}
              expanded={expandedExId === ex.id}
              onToggleExpand={id => setExpandedExId(prev => (prev === id ? null : id))}
              restState={restState} setRestState={setRestState} />
          ))}
        </div>
      )}
    </section>
  );
}
