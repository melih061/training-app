import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api } from '../api.js';
import { fmtNum, fmtShort, fmtTime, sessionOn, sessionVolume, workingSetsOf } from '../util.js';
import { EXERCISE_LIBRARY } from '../../../shared/exercises.js';
import { MUSCLE_GROUPS } from '../../../shared/muscles.js';
import { computeMuscleRecovery, computeStrengthPeriodComparison } from '../../../shared/intelligence.js';
import { readWorkoutFeedback, saveWorkoutFeedback } from '../local/dailyTrackers.js';
import ExerciseCard from '../components/ExerciseCard.jsx';
import ExerciseEditRow from '../components/ExerciseEditRow.jsx';
import ExerciseDemoShowcase from '../components/ExerciseDemoShowcase.jsx';
import { IconCheck, IconChevronDown, IconEdit, IconPlus, IconRefresh, IconTrend, IconX } from '../components/Icons.jsx';
import heroAthleteImg from '../assets/figures/hero-athlete.jpg';
import exSquatImg from '../assets/figures/ex-squat.jpg';
import exRdlImg from '../assets/figures/ex-rdl.jpg';
import exPressImg from '../assets/figures/ex-press.jpg';

function heroImgForDay(day) {
  const txt = `${day?.name || ''} ${day?.focus || ''}`.toLowerCase();
  if (/unterkörper|beine|leg|squat|quad|kniebeuge/.test(txt)) return exSquatImg;
  if (/pull|rücken|rdl|kreuzheben|deadlift|posterior|beinbeuger/.test(txt)) return exRdlImg;
  if (/push|oberkörper|brust|schulter|press/.test(txt)) return exPressImg;
  return heroAthleteImg;
}

const Running = lazy(() => import('./Running.jsx'));
const SplitConfiguratorModal = lazy(() => import('../components/SplitConfiguratorModal.jsx'));

const swapKey = (userId, date) => `ta_swaps_${userId}_${date}`;

function readSwaps(userId, date) {
  try { return JSON.parse(localStorage.getItem(swapKey(userId, date)) || '{}'); } catch { return {}; }
}

function ExerciseLibraryPicker({
  title,
  query,
  setQuery,
  muscle,
  setMuscle,
  items,
  onSelect,
  onClose,
}) {
  return (
    <section className="card stack-sm" aria-label={title}>
      <div className="card-head" style={{ marginBottom: 0 }}>
        <span className="sec-h2">{title}</span>
        <button
          type="button"
          className="hbtn"
          style={{ minWidth: 36, minHeight: 36, padding: 0 }}
          onClick={onClose}
          aria-label="Bibliothek schließen"
        >
          <IconX width={16} height={16} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="ed-grid">
        <input
          className="field-input"
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Übung suchen (z. B. Bankdrücken)…"
          aria-label="Übung suchen"
        />
        <select
          className="field-select"
          value={muscle}
          onChange={e => setMuscle(e.target.value)}
          aria-label="Nach Muskelgruppe filtern"
        >
          <option value="">Alle Muskelgruppen</option>
          {MUSCLE_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="lib-list">
        {items.map(item => (
          <button
            key={item.name}
            type="button"
            className="lib-item"
            onClick={() => onSelect(item)}
          >
            <div>
              <div className="lib-name">{item.name}</div>
              <div className="card-meta">{item.muscle}{item.restSec ? ` · ${item.restSec}s Pause` : ''}</div>
            </div>
            <IconPlus width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </button>
        ))}
        {!items.length && (
          <div className="card-meta" style={{ padding: '6px 2px' }}>Kein Treffer in der Bibliothek.</div>
        )}
      </div>
      <button type="button" className="btn-secondary" onClick={() => onSelect(null)}>
        <IconPlus width={15} height={15} strokeWidth={2} aria-hidden="true" />
        {query.trim() ? `„${query.trim()}“ als eigene Übung anlegen` : 'Freie eigene Übung anlegen'}
      </button>
    </section>
  );
}

export default function Training({
  planSection = 'kraft', setPlanSection,
  selectedDayId, setSelectedDayId, expandedExId, setExpandedExId,
  editMode, setEditMode, workout, timer, startWorkout, finishWorkout, onDismissSummary, onStartRest,
  onStartGps, onViewActivity, onOpenAnalysis, openSplitSignal = 0, theme = 'dark',
}) {
  const { state, userId, savePlan, addSession, saveFeedback, showToast } = useApp();
  const [finishing, setFinishing] = useState(false);
  const [armedReset, setArmedReset] = useState(false);
  const [newestExId, setNewestExId] = useState(null);
  const [logDate, setLogDate] = useState(() => state.today);
  const [dateOpen, setDateOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerMuscle, setPickerMuscle] = useState('');
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusTab, setStatusTab] = useState('progress'); // progress | recovery
  const [progressPeriod, setProgressPeriod] = useState(7);
  const [splitOpen, setSplitOpen] = useState(false);
  const [sessionRpe, setSessionRpe] = useState(null);
  const [swaps, setSwaps] = useState(() => readSwaps(userId, state.today));
  const [feedback, setFeedback] = useState({ pump: null, fatigue: null });

  useEffect(() => {
    if (!workout.summary) return;
    const fbDate = workout.summary.date || state.today;
    const fbDayId = workout.summary.dayId;
    const fromState = Array.isArray(state.workoutFeedback)
      ? state.workoutFeedback.find(r => r.date === fbDate && r.dayId === fbDayId)
      : null;
    if (fromState) {
      setFeedback({ pump: fromState.pump || null, fatigue: fromState.fatigue || null });
    } else {
      setFeedback(readWorkoutFeedback(userId, fbDate, fbDayId));
    }
  }, [workout.summary, state.workoutFeedback, userId, state.today]);

  // Sync logDate on user switch or overnight rollover (if not backdating)
  useEffect(() => {
    setLogDate(prev => (prev > state.today ? state.today : prev || state.today));
  }, [state.today, userId]);

  useEffect(() => {
    setSwaps(readSwaps(userId, logDate));
  }, [userId, logDate]);

  useEffect(() => {
    if (openSplitSignal > 0) setSplitOpen(true);
  }, [openSplitSignal]);

  const plan = state.plan || [];
  const day = plan.find(d => d.id === selectedDayId) || plan[0];

  /* Compute superset labels (A1, A2, B1, B2) when >= 2 exercises share a superset group */
  const supersetMeta = useMemo(() => {
    if (!day) return { labels: {}, nextInGroup: {} };
    const groups = new Map();
    for (const ex of day.exercises) {
      if (!ex.superset) continue;
      if (!groups.has(ex.superset)) groups.set(ex.superset, []);
      groups.get(ex.superset).push(ex.id);
    }
    const labels = {};
    const nextInGroup = {};
    for (const [grp, ids] of groups.entries()) {
      if (ids.length < 2) continue;
      ids.forEach((id, i) => {
        labels[id] = `${grp}${i + 1}`;
        if (i < ids.length - 1) nextInGroup[id] = ids[i + 1];
      });
    }
    return { labels, nextInGroup };
  }, [day]);

  const filteredLibrary = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter(item => {
      if (pickerMuscle && item.muscle !== pickerMuscle) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.muscle.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 24);
  }, [pickerQuery, pickerMuscle]);

  const muscleRecovery = useMemo(
    () => computeMuscleRecovery({ logs: state.logs, plan, today: state.today }),
    [state.logs, plan, state.today]
  );
  const recoveryReadyCount = muscleRecovery.filter(r => r.status === 'bereit').length;
  const recoveryTiredCount = muscleRecovery.filter(r => r.status === 'ermuedet').length;
  const periodComp = useMemo(
    () => computeStrengthPeriodComparison({ logs: state.logs, plan, today: state.today, periodDays: progressPeriod }),
    [state.logs, plan, state.today, progressPeriod]
  );

  if (!day) return <div className="card">Kein Trainingsplan vorhanden.</div>;

  const isBackdating = logDate !== state.today;
  const dateStats = sessionVolume(state.logs, plan, day.id, logDate);
  const isActive = workout.active && workout.dayId === day.id;
  const progressPct = day.sets > 0 ? Math.min(100, Math.round((dateStats.sets / day.sets) * 100)) : 0;
  const elapsedMs = timer.running ? Date.now() - timer.start : timer.elapsed;
  const completedEx = day.exercises.filter(ex => {
    const sess = sessionOn(state.logs, day.id, ex.id, logDate);
    return workingSetsOf(sess?.sets).length >= (parseInt(ex.sets, 10) || 3);
  }).length;

  function handleSwapToday(exId, altName) {
    const k = `${day.id}:${exId}`;
    const next = { ...swaps };
    if (!altName) delete next[k];
    else next[k] = altName;
    setSwaps(next);
    try { localStorage.setItem(swapKey(userId, logDate), JSON.stringify(next)); } catch { /* quota */ }
    showToast(altName ? `Für heute getauscht: ${altName}` : 'Original-Übung wiederhergestellt', 'ok');
  }

  function handleAfterSet(ex, setType, restSec) {
    if (setType !== 'working' && setType !== 'failure') return;
    const nextPartnerId = supersetMeta.nextInGroup[ex.id];
    if (nextPartnerId) {
      setExpandedExId(nextPartnerId);
      const partner = day.exercises.find(e => e.id === nextPartnerId);
      showToast(`Supersatz → direkt weiter mit ${partner?.name || 'Partnerübung'}`);
      return;
    }
    onStartRest?.(restSec, ex.name);
  }

  async function saveExercise(updated) {
    const nextPlan = plan.map(d => (d.id !== day.id ? d : {
      ...d,
      exercises: d.exercises.map(e => (e.id === updated.id ? updated : e)),
    }));
    await savePlan(nextPlan);
  }

  async function deleteExercise(exId) {
    const nextPlan = plan.map(d => (d.id !== day.id ? d : {
      ...d,
      exercises: d.exercises.filter(e => e.id !== exId),
    }));
    await savePlan(nextPlan);
  }

  async function moveExercise(index, delta) {
    const to = index + delta;
    if (to < 0 || to >= day.exercises.length) return;
    const list = [...day.exercises];
    const [item] = list.splice(index, 1);
    list.splice(to, 0, item);
    const nextPlan = plan.map(d => (d.id !== day.id ? d : { ...d, exercises: list }));
    await savePlan(nextPlan);
  }

  async function addFromTemplate(tpl) {
    const newId = `${day.id}_${Date.now().toString(36)}`;
    const nextEx = {
      id: newId,
      name: tpl?.name || pickerQuery.trim() || 'Neue Übung',
      sets: '3',
      reps: tpl?.mode === 'time_sec' ? '45–60 Sek.' : '8–12',
      muscle: tpl?.muscle || pickerMuscle || '',
      mode: tpl?.mode || 'external',
      tip: tpl?.tip || '',
    };
    if (tpl?.stepKg) nextEx.stepKg = tpl.stepKg;
    if (tpl?.restSec) nextEx.restSec = tpl.restSec;

    const nextPlan = plan.map(d => (d.id !== day.id ? d : {
      ...d,
      exercises: [...d.exercises, nextEx],
    }));
    const ok = await savePlan(nextPlan);
    if (ok) {
      setNewestExId(newId);
      if (!editMode) setExpandedExId(newId);
      setPickerOpen(false);
      setPickerQuery('');
      setPickerMuscle('');
    }
  }

  async function resetDay() {
    if (!armedReset) { setArmedReset(true); return; }
    setArmedReset(false);
    try {
      const { defaults } = await api.planDefaults(userId);
      const def = (defaults || []).find(d => d.id === day.id);
      if (!def) { showToast('Keine Standard-Vorlage für diesen Tag', 'err'); return; }
      const nextPlan = plan.map(d => (d.id === day.id ? def : d));
      await savePlan(nextPlan);
    } catch (e) {
      showToast(e.message || 'Zurücksetzen fehlgeschlagen', 'err');
    }
  }

  async function handleFinish() {
    if (finishing) return;
    setFinishing(true);
    try {
      const elapsed = timer.running ? Date.now() - timer.start : timer.elapsed;
      const mins = Math.max(1, Math.round(elapsed / 60000));
      const payload = {
        dayId: day.id,
        date: logDate,
        sets: dateStats.sets,
        planned: day.sets,
        completed: completedEx,
        volume: dateStats.vol,
        minutes: isBackdating ? Math.max(30, dateStats.sets * 3) : mins,
      };
      const ok = await addSession(payload);
      if (ok) {
        finishWorkout({ ...payload, dayName: day.name, rpe: sessionRpe });
        setSessionRpe(null);
      }
    } finally {
      setFinishing(false);
    }
  }

  if (planSection === 'laufen') {
    return (
      <div className="stack">
        <div className="seg" role="tablist" aria-label="Bereich wählen">
          <button type="button" role="tab" aria-selected={false} className="seg-btn" onClick={() => setPlanSection?.('kraft')}>
            Krafttraining
          </button>
          <button type="button" role="tab" aria-selected={true} className="seg-btn active" onClick={() => setPlanSection?.('laufen')}>
            Laufen &amp; Karte
          </button>
        </div>
        <Suspense fallback={<div className="card card-meta">Karte wird geladen…</div>}>
          <Running onStartGps={onStartGps} onViewActivity={onViewActivity} theme={theme} />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="stack">
      {/* Top 2-way switch: Krafttraining vs. Laufen & Karte */}
      <div className="seg" role="tablist" aria-label="Bereich wählen">
        <button type="button" role="tab" aria-selected={true} className="seg-btn active" onClick={() => setPlanSection?.('kraft')}>
          Krafttraining
        </button>
        <button type="button" role="tab" aria-selected={false} className="seg-btn" onClick={() => setPlanSection?.('laufen')}>
          Laufen &amp; Karte
        </button>
      </div>

      {/* Sleek Horizontal Day Selector Pills */}
      <div className="train-day-pills" role="group" aria-label="Trainingstag wählen">
        {plan.map(d => {
          const active = d.id === day.id;
          return (
            <button
              key={d.id}
              type="button"
              className={`train-day-pill${active ? ' active' : ''}`}
              onClick={() => { setSelectedDayId(d.id); setExpandedExId(null); setArmedReset(false); setPickerOpen(false); }}
              aria-pressed={active}
            >
              <span className="train-day-pill-abbr">{d.abbr}</span>
              <span className="train-day-pill-meta num">{d.sets} S.</span>
            </button>
          );
        })}
      </div>

      {/* Editorial Full-Bleed Workout Hero Card */}
      <section className="train-hero-card">
        <div className="train-hero-media">
          <img src={heroImgForDay(day)} alt="" aria-hidden="true" className="train-hero-bg-img" />
          <div className="train-hero-scrim" aria-hidden="true" />

          <div className="train-hero-topbar">
            <span className={`train-hero-badge${isBackdating ? ' is-backdating' : isActive ? ' is-active' : ''}`}>
              {isBackdating ? 'Nachtrag' : isActive ? 'Aktiv' : 'Heute'}
            </span>
            <div className="train-hero-utils">
              {!editMode && (
                <>
                  <button
                    type="button"
                    className="train-glass-btn"
                    onClick={() => setSplitOpen(true)}
                    aria-label="Split und Trainingstage anpassen"
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    className={`train-glass-btn${isBackdating ? ' active' : ''}`}
                    onClick={() => setDateOpen(o => !o)}
                    aria-expanded={dateOpen}
                    aria-label="Trainingsdatum wählen oder nachtragen"
                  >
                    {isBackdating ? fmtShort(logDate) : 'Datum'}
                  </button>
                </>
              )}
              <button
                type="button"
                className={`train-glass-btn${editMode ? ' active' : ''}`}
                onClick={() => { setEditMode(m => !m); setArmedReset(false); setPickerOpen(false); }}
                aria-pressed={editMode}
              >
                {editMode
                  ? <><IconCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" /> Fertig</>
                  : <><IconEdit width={14} height={14} strokeWidth={1.9} aria-hidden="true" /> Plan</>}
              </button>
            </div>
          </div>

          <div className="train-hero-bottom">
            <h2 className="train-hero-title">{day.name}</h2>
            <div className="train-hero-chips">
              <span className="train-hero-chip num">~{day.mins || Math.max(20, Math.round(day.sets * 3 + 6))} Min</span>
              <span className="train-hero-chip num">{day.sets} Sätze</span>
              <span className="train-hero-chip num">{day.exercises.length} Übungen</span>
              {isActive && elapsedMs > 0 && (
                <span className="train-hero-chip is-live num">{fmtTime(elapsedMs)}</span>
              )}
              {isBackdating && (
                <span className="train-hero-chip is-warn">Nachtrag · {fmtShort(logDate)}</span>
              )}
            </div>
          </div>
        </div>

        <div className="train-hero-body">
          {/* 3-Column Metrics Strip */}
          <div className="train-metrics-strip">
            <div className="train-metric">
              <span className="train-metric-lbl">Fortschritt</span>
              <strong className="train-metric-val num">{dateStats.sets}/{day.sets}</strong>
              <span className="train-metric-sub num">
                {dateStats.vol > 0 ? `${fmtNum(dateStats.vol)} kg` : `${completedEx}/${day.exercises.length} Üb.`}
              </span>
            </div>

            <div className="train-metric">
              <span className="train-metric-lbl">Intensität</span>
              <div className="train-rpe-dots" role="group" aria-label="Session RPE">
                {[6, 7, 8, 9, 10].map(v => {
                  const filled = sessionRpe !== null && v <= sessionRpe;
                  return (
                    <button
                      key={v}
                      type="button"
                      className={`train-rpe-dot${filled ? ' active' : ''}`}
                      onClick={() => setSessionRpe(prev => (prev === v ? null : v))}
                      aria-label={`RPE ${v}`}
                      aria-pressed={sessionRpe === v}
                      title={`RPE ${v}`}
                    />
                  );
                })}
              </div>
              <span className="train-metric-sub num">
                {sessionRpe !== null ? `RPE ${sessionRpe}` : 'RPE 6–10'}
              </span>
            </div>

            <div className="train-metric">
              <span className="train-metric-lbl">Fokus</span>
              <strong className="train-metric-val train-metric-focus">
                {day.focus || `${day.exercises.length} Übungen`}
              </strong>
              <span className="train-metric-sub num">{completedEx}/{day.exercises.length} erledigt</span>
            </div>
          </div>

          {/* Slim Razor-Sharp Progress Bar */}
          <div
            className="flat-bar train-hero-progress"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workout-Fortschritt"
          >
            <div className="flat-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>

          {/* Collapsible Backdating Picker */}
          {dateOpen && !editMode && (
            <div className="inline-drawer">
              <label className="field" style={{ flex: 1 }}>
                <span className="field-lbl">Datum für Sätze &amp; Abschluss (Nachtragen)</span>
                <input
                  type="date"
                  className="field-input"
                  value={logDate}
                  max={state.today}
                  onChange={e => { if (e.target.value) setLogDate(e.target.value); }}
                />
              </label>
              {isBackdating && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ alignSelf: 'flex-end' }}
                  onClick={() => { setLogDate(state.today); setDateOpen(false); }}
                >
                  Heute
                </button>
              )}
            </div>
          )}

          {/* Action Bar */}
          {!editMode && (
            <div className="train-hero-acts">
              {!isActive && dateStats.sets === 0 && !isBackdating && (
                <button type="button" className="btn-primary train-cta-primary" onClick={() => startWorkout(day.id)}>
                  Workout starten
                </button>
              )}
              {(isActive || dateStats.sets > 0) && (
                <button type="button" className="btn-primary train-cta-primary" disabled={finishing} onClick={handleFinish}>
                  {finishing ? 'Speichert…' : isBackdating ? `Nachtrag (${fmtShort(logDate)}) abschließen` : 'Workout abschließen'}
                </button>
              )}
              {onOpenAnalysis && (
                <button type="button" className="btn-secondary train-cta-analysis" onClick={onOpenAnalysis}>
                  <IconTrend width={14} height={14} strokeWidth={1.9} aria-hidden="true" />
                  Analyse
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Post-workout summary with dismiss button & optional RP feedback */}
      {workout.summary && (() => {
        const updateFb = patch => {
          const fbDate = workout.summary.date || state.today;
          const fbDayId = workout.summary.dayId;
          const next = saveWorkoutFeedback(userId, fbDate, fbDayId, patch);
          setFeedback(next);
          saveFeedback({ date: fbDate, dayId: fbDayId, ...next });
        };
        const fbHint = feedback.fatigue === 'hoch'
          ? 'Hohe Ermüdung — nächste Einheit ggf. −1 Satz oder Deload einplanen.'
          : feedback.pump === 'wenig' && feedback.fatigue === 'frisch'
            ? 'Frisch & noch Luft — beim nächsten Mal +1 Satz oder +2,5 kg testen.'
            : feedback.pump === 'optimal' || feedback.pump === 'stark'
              ? 'Guter Trainingsreiz — Volumen beibehalten und sauber steigern.'
              : null;
        return (
          <section className="card" style={{ borderColor: 'var(--acc-brd)' }} role="status">
            <div className="card-head" style={{ marginBottom: 4 }}>
              <h2 className="sec-h2" style={{ color: 'var(--ink-1)' }}>{workout.summary.dayName} abgeschlossen</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="pill ok num">{workout.summary.minutes} Min</span>
                {onDismissSummary && (
                  <button
                    type="button"
                    className="meal-del-btn"
                    style={{ minWidth: 30, minHeight: 30 }}
                    onClick={onDismissSummary}
                    aria-label="Zusammenfassung schließen"
                  >
                    <IconX width={14} height={14} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div className="card-meta" style={{ color: 'var(--ink-2)' }}>
              {workout.summary.sets} Arbeitssätze · {fmtNum(workout.summary.volume)} kg Volumen
              {workout.summary.rpe ? ` · RPE ${workout.summary.rpe}/10` : ''}.
            </div>

            <div className="ex-zone" style={{ marginTop: 10 }}>
              <div className="checkin-row">
                <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 500 }}>Reiz / Pump</span>
                <div className="mini-seg" role="group" aria-label="Trainingsreiz">
                  {[
                    { k: 'wenig', l: 'Wenig' },
                    { k: 'optimal', l: 'Optimal' },
                    { k: 'stark', l: 'Stark' },
                  ].map(o => (
                    <button key={o.k} type="button" className={feedback.pump === o.k ? 'acc on' : ''} style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => updateFb({ pump: o.k })}>
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="checkin-row">
                <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 500 }}>Ermüdung</span>
                <div className="mini-seg" role="group" aria-label="Ermüdung">
                  {[
                    { k: 'frisch', l: 'Frisch' },
                    { k: 'mittel', l: 'Mittel' },
                    { k: 'hoch', l: 'Hoch' },
                  ].map(o => (
                    <button key={o.k} type="button" className={feedback.fatigue === o.k ? 'acc on' : ''} style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => updateFb({ fatigue: o.k })}>
                      {o.l}
                    </button>
                  ))}
                </div>
              </div>
              {fbHint && <div className="card-meta" style={{ color: 'var(--acc)', fontWeight: 500 }}>{fbHint}</div>}
            </div>
          </section>
        );
      })()}

      {/* Exercises List immediately visible (or Plan Editor) */}
      {!editMode ? (
        <section className="train-timeline-wrap" aria-label="Übungen">
          <div className="train-tl-head">
            <h3 className="train-tl-title">Übungen</h3>
            <span className="train-tl-meta num">
              {completedEx}/{day.exercises.length} erledigt · {day.sets} Sätze
            </span>
          </div>

          <div className="train-timeline">
            {day.exercises.map(ex => {
              const exSess = sessionOn(state.logs, day.id, ex.id, logDate);
              const exPlanned = parseInt(ex.sets, 10) || 3;
              const exDone = workingSetsOf(exSess?.sets).length >= exPlanned;
              const isExActive = expandedExId === ex.id;
              return (
                <div key={ex.id} className="train-tl-item">
                  <div className="train-tl-rail" aria-hidden="true">
                    <span className={`train-tl-node${exDone ? ' done' : isExActive ? ' active' : ''}`}>
                      {exDone && <IconCheck width={10} height={10} strokeWidth={2.8} />}
                    </span>
                    <span className="train-tl-line" />
                  </div>
                  <div className="train-tl-content">
                    <ExerciseCard
                      day={day}
                      ex={ex}
                      logDate={logDate}
                      swapOverride={swaps[`${day.id}:${ex.id}`] || null}
                      onSwapToday={alt => handleSwapToday(ex.id, alt)}
                      supersetLabel={supersetMeta.labels[ex.id] || null}
                      expanded={isExActive}
                      onToggle={() => setExpandedExId(prev => (prev === ex.id ? null : ex.id))}
                      onAfterSet={(setType, restSec) => handleAfterSet(ex, setType, restSec)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {pickerOpen ? (
            <ExerciseLibraryPicker
              title="Übung hinzufügen"
              query={pickerQuery}
              setQuery={setPickerQuery}
              muscle={pickerMuscle}
              setMuscle={setPickerMuscle}
              items={filteredLibrary}
              onSelect={addFromTemplate}
              onClose={() => setPickerOpen(false)}
            />
          ) : (
            <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={() => setPickerOpen(true)}>
              <IconPlus width={15} height={15} strokeWidth={2} aria-hidden="true" />
              Übung hinzufügen
            </button>
          )}
        </section>
      ) : (
        <div className="stack">
          {day.exercises.map((ex, i) => (
            <ExerciseEditRow
              key={ex.id}
              ex={ex}
              index={i}
              total={day.exercises.length}
              autoFocus={ex.id === newestExId}
              onSave={saveExercise}
              onDelete={() => deleteExercise(ex.id)}
              onMove={delta => moveExercise(i, delta)}
              onError={msg => showToast(msg, 'err')}
            />
          ))}

          {pickerOpen ? (
            <ExerciseLibraryPicker
              title="Übungsbibliothek"
              query={pickerQuery}
              setQuery={setPickerQuery}
              muscle={pickerMuscle}
              setMuscle={setPickerMuscle}
              items={filteredLibrary}
              onSelect={addFromTemplate}
              onClose={() => setPickerOpen(false)}
            />
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-primary" style={{ flex: 1 }} onClick={() => setPickerOpen(true)}>
                <IconPlus width={16} height={16} strokeWidth={2} aria-hidden="true" /> Übung hinzufügen
              </button>
              <button
                className={`btn-danger${armedReset ? ' armed' : ''}`}
                onClick={resetDay}
                onBlur={() => setArmedReset(false)}
              >
                <IconRefresh width={15} height={15} strokeWidth={1.8} aria-hidden="true" />
                {armedReset ? 'Zurücksetzen?' : 'Standard'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Exercise Demo Showcase (collapsible video/illustration preview) */}
      {!editMode && (
        <ExerciseDemoShowcase
          plan={plan}
          onJumpToExercise={(dayId, exId) => {
            setSelectedDayId(dayId);
            setExpandedExId(exId);
            setEditMode(false);
          }}
        />
      )}

      {/* Single Combined Collapsible Block below exercises: Status & Erholung */}
      {!editMode && (
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            style={{ minHeight: 44, padding: '10px 14px' }}
            onClick={() => setStatusOpen(o => !o)}
            aria-expanded={statusOpen}
          >
            <div style={{ minWidth: 0 }}>
              <div className="card-title" style={{ fontSize: 13 }}>Status &amp; Erholung</div>
              <div className="card-meta num" style={{ marginTop: 1 }}>
                {periodComp.current.sets} Sätze ({progressPeriod === 7 ? '7T' : '30T'})
                {muscleRecovery.length > 0 ? ` · ${recoveryReadyCount} bereit${recoveryTiredCount > 0 ? ` · ${recoveryTiredCount} ermüdet` : ''}` : ''}
              </div>
            </div>
            <IconChevronDown
              width={15} height={15} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: statusOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>

          {statusOpen && (
            <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="seg" role="tablist" aria-label="Status-Ansicht">
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusTab === 'progress'}
                  className={`seg-btn${statusTab === 'progress' ? ' active' : ''}`}
                  style={{ minHeight: 34 }}
                  onClick={() => setStatusTab('progress')}
                >
                  Fortschritt
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusTab === 'recovery'}
                  className={`seg-btn${statusTab === 'recovery' ? ' active' : ''}`}
                  style={{ minHeight: 34 }}
                  onClick={() => setStatusTab('recovery')}
                >
                  Erholung
                </button>
              </div>

              {statusTab === 'progress' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div className="mini-seg" role="group" aria-label="Fortschritt-Zeitraum">
                      <button type="button" className={progressPeriod === 7 ? 'on' : ''} onClick={() => setProgressPeriod(7)}>Woche</button>
                      <button type="button" className={progressPeriod === 30 ? 'on' : ''} onClick={() => setProgressPeriod(30)}>Monat</button>
                    </div>
                    <span className="card-meta">vs. {progressPeriod === 7 ? 'Vorwoche' : 'Vormonat'}</span>
                  </div>

                  <div className="kpi-grid" style={{ marginTop: 0 }}>
                    <div className="kpi-item">
                      <div className="kpi-lbl">Sätze</div>
                      <div className="kpi-val" style={{ fontSize: 18 }}>{periodComp.current.sets}</div>
                      {periodComp.previous.sets > 0 && (
                        <div className={`period-delta${periodComp.deltas.setsDelta > 0 ? ' pos' : ''}`}>
                          {periodComp.deltas.setsDelta > 0 ? '+' : ''}{periodComp.deltas.setsDelta}
                        </div>
                      )}
                    </div>
                    <div className="kpi-item">
                      <div className="kpi-lbl">Volumen</div>
                      <div className="kpi-val" style={{ fontSize: 18 }}>
                        {periodComp.current.volume >= 1000
                          ? <>{(periodComp.current.volume / 1000).toFixed(1).replace('.', ',')}<span> t</span></>
                          : <>{fmtNum(periodComp.current.volume)}<span> kg</span></>}
                      </div>
                      {periodComp.deltas.volumeDeltaPct !== null && (
                        <div className={`period-delta${periodComp.deltas.volumeDeltaPct > 0 ? ' pos' : ''}`}>
                          {periodComp.deltas.volumeDeltaPct > 0 ? '+' : ''}{periodComp.deltas.volumeDeltaPct}%
                        </div>
                      )}
                    </div>
                    <div className="kpi-item">
                      <div className="kpi-lbl">Tage</div>
                      <div className="kpi-val" style={{ fontSize: 18 }}>{periodComp.current.trainingDays}</div>
                      {periodComp.previous.trainingDays > 0 && (
                        <div className={`period-delta${periodComp.deltas.daysDelta > 0 ? ' pos' : ''}`}>
                          {periodComp.deltas.daysDelta > 0 ? '+' : ''}{periodComp.deltas.daysDelta}
                        </div>
                      )}
                    </div>
                  </div>

                  {periodComp.exerciseProgress.length > 0 && (
                    <div className="period-list">
                      {periodComp.exerciseProgress.slice(0, 4).map(ep => (
                        <div key={`${ep.dayId}|${ep.exId}`} className="period-row">
                          <span style={{ color: 'var(--ink-1)', fontWeight: 500, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ep.name}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                            <span className="card-meta num">
                              {ep.currentBestE1rm !== null ? `${ep.currentBestE1rm.toLocaleString('de-DE')} kg` : `${ep.sets} S.`}
                            </span>
                            {ep.deltaKg !== null && (
                              <span className={`pill ${ep.deltaKg > 0 ? 'ok' : 'muted'} num`}>
                                {ep.deltaKg > 0 ? '+' : ''}{ep.deltaKg.toLocaleString('de-DE')} kg
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {onOpenAnalysis && (
                    <button type="button" className="btn-secondary" style={{ width: '100%', minHeight: 38, fontSize: 12.5 }} onClick={onOpenAnalysis}>
                      Vollständige Kraft-Analyse →
                    </button>
                  )}
                </div>
              ) : muscleRecovery.length > 0 ? (
                <div className="recovery-grid">
                  {muscleRecovery.map(r => (
                    <div key={r.muscle} className="recovery-item">
                      <div className="recovery-top">
                        <span className="recovery-name">{r.muscle}</span>
                        <span className={`recovery-lbl ${r.status}`}>
                          {r.daysAgo === null ? r.label : r.daysAgo === 0 ? 'Heute' : r.daysAgo === 1 ? 'Gestern' : `vor ${r.daysAgo}T`}
                        </span>
                      </div>
                      <div className="recovery-bar">
                        <div className={`recovery-bar-fill ${r.status}`} style={{ width: `${r.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-meta">Noch keine Trainingsdaten für die Muskel-Erholung vorhanden.</div>
              )}
            </div>
          )}
        </section>
      )}

      {splitOpen && (
        <Suspense fallback={null}>
          <SplitConfiguratorModal
            open={splitOpen}
            onClose={() => setSplitOpen(false)}
            onApplied={firstId => {
              if (firstId) setSelectedDayId(firstId);
              setExpandedExId(null);
              setEditMode(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
