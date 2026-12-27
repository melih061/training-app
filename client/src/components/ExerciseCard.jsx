import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import {
  allTimeMax, exData, fmtShort, isWorkingSet, lastLoggedSet, platesPerSide,
  previousSetsOf, progressionTarget, repRange, restSecsFor, sessionOn,
  stepForExercise, topSet, warmupSetsFor, workingSetsOf,
} from '../util.js';
import { alternativesFor, isBarbellExercise } from '../../../shared/exercises.js';
import { muscleOf } from '../../../shared/muscles.js';
import Stepper from './Stepper.jsx';
import Sparkline from './Sparkline.jsx';
import { IconCheck, IconChevronDown, IconDumbbell, IconEdit, IconRefresh, IconTrash } from './Icons.jsx';
import heroAthleteImg from '../assets/figures/hero-athlete.jpg';
import exSquatImg from '../assets/figures/ex-squat.jpg';
import exRdlImg from '../assets/figures/ex-rdl.jpg';
import exPressImg from '../assets/figures/ex-press.jpg';

function thumbForExercise(ex) {
  const name = (ex?.name || '').toLowerCase();
  if (/kniebeuge|squat|beinpresse|ausfallschritt|bulgar/.test(name)) return exSquatImg;
  if (/rdl|rumän|kreuzheben|deadlift|hip thrust|good morning|beinbeuger/.test(name)) return exRdlImg;
  if (/schulterdrücken|overhead|military|bankdrücken|schrägbank|bench|press|dips/.test(name)) return exPressImg;
  if (/curl|bizeps|hammer|arm/.test(name)) return heroAthleteImg;
  return null;
}

export default function ExerciseCard({
  day, ex, logDate, swapOverride, onSwapToday, supersetLabel, expanded, onToggle, onAfterSet,
}) {
  const { state, logSet, updateLogSet, deleteLogSet, undoSet, saveNote, showToast } = useApp();
  const activeDate = logDate || state.today;
  const displayName = swapOverride || ex.name;
  const effectiveEx = swapOverride ? { ...ex, name: swapOverride } : ex;
  const uiConfig = state.user?.prefs?.uiConfig || {};
  const hideRir = Boolean(uiConfig.hideRir);
  const compactWorkout = Boolean(uiConfig.compactWorkout);

  const data = exData(state.logs, day.id, ex.id);
  const dateSess = sessionOn(state.logs, day.id, ex.id, activeDate);
  const allDateSets = dateSess?.sets || [];
  const workingDate = workingSetsOf(allDateSets);
  const planned = parseInt(ex.sets, 10) || 3;
  const doneSets = workingDate.length;

  const lastOnDate = lastLoggedSet(state.logs, day.id, ex.id, activeDate);
  const lastAny = lastLoggedSet(state.logs, day.id, ex.id);
  const prevSets = previousSetsOf(state.logs, day.id, ex.id, activeDate);
  const prevSess = data.history.find(h => h.date < activeDate && workingSetsOf(h.sets).length > 0) || null;
  const target = progressionTarget(state.logs, day.id, ex, activeDate);

  const preset = (doneSets > 0 ? lastOnDate : null) || target || lastAny;
  const [lo] = repRange(ex);
  const isTimed = ex.mode === 'time_sec';

  const [kg, setKg] = useState(() => preset?.kg ?? 0);
  const [reps, setReps] = useState(() => preset?.reps ?? lo);
  const [setType, setSetType] = useState('working');
  const [rir, setRir] = useState(2);
  const [note, setNote] = useState(data.note || '');
  const [editingSet, setEditingSet] = useState(null);
  const [holdSec, setHoldSec] = useState(null);
  const [helperTool, setHelperTool] = useState(null); // null | 'warmup' | 'plates' | 'swap' | 'rest'
  const [restOverride, setRestOverride] = useState(null);
  const noteTimer = useRef(null);
  const pendingNote = useRef(null);

  useEffect(() => { setNote(data.note || ''); }, [data.note, ex.id, day.id]);

  useEffect(() => {
    const p = (doneSets > 0 ? lastOnDate : null) || target || lastAny;
    if (p) {
      setKg(p.kg ?? 0);
      setReps(p.reps ?? lo);
    } else {
      setKg(0);
      setReps(lo);
    }
    setEditingSet(null);
    setHelperTool(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day.id, ex.id, activeDate, state.user?.id]);

  useEffect(() => () => {
    if (noteTimer.current) {
      clearTimeout(noteTimer.current);
      if (pendingNote.current !== null) saveNote(day.id, ex.id, pendingNote.current);
    }
  }, [day.id, ex.id, saveNote]);

  useEffect(() => {
    if (holdSec === null) return;
    if (holdSec <= 0) {
      setHoldSec(null);
      showToast(`${displayName}: Haltezeit erreicht!`, 'ok');
      return;
    }
    const iv = setInterval(() => setHoldSec(s => (s !== null ? s - 1 : null)), 1000);
    return () => clearInterval(iv);
  }, [holdSec, displayName, showToast]);

  const stepKg = stepForExercise(ex, Number(kg) || 0);
  const defaultRestSec = ex.restSec >= 30 ? ex.restSec : (uiConfig.defaultRestSec >= 30 ? uiConfig.defaultRestSec : restSecsFor(ex));
  const restSec = restOverride ?? defaultRestSec;
  const numKg = Number(kg) || 0;
  const numReps = Math.round(Number(reps) || 0);
  const prevBest = allTimeMax(state.logs, day.id, ex.id);
  const liveE1rm = !isTimed && numKg > 0 && numReps > 0 && numReps <= 12
    ? Math.round((numReps === 1 ? numKg : numKg * (1 + numReps / 30)) * 10) / 10
    : null;
  const isLivePR = liveE1rm !== null && prevBest && liveE1rm > (prevBest.e1rm || 0) + 0.1;
  const warmups = !isTimed ? warmupSetsFor(numKg, stepKg) : [];
  const showBarbellPlates = !isTimed && isBarbellExercise(effectiveEx) && numKg >= 20;
  const plateCalc = showBarbellPlates ? platesPerSide(numKg, 20) : null;
  const muscle = ex.muscle || muscleOf(ex);
  const alternatives = alternativesFor(effectiveEx, muscle);

  async function doLog(customKg, customReps, customType = setType, customRir = rir) {
    const valKg = Number(customKg) || 0;
    const valReps = Math.round(Number(customReps) || 0);
    if (!valKg && !valReps) { showToast('Gewicht oder Wiederholungen angeben', 'err'); return; }

    const effectiveRir = (customType === 'warmup' || isTimed)
      ? null
      : (customType === 'failure' ? 0 : customRir);
    const outcome = await logSet(
      day.id, ex.id, valKg, valReps, customType,
      effectiveRir,
      activeDate
    );
    if (outcome === 'error') return;

    if (outcome === 'ok') {
      const score = valKg > 0 ? valKg * (1 + Math.min(12, valReps) / 30) : valReps;
      const isPR = customType !== 'warmup' && prevBest && score > (prevBest.e1rm || 0) + 0.1;
      if (isPR) {
        showToast(`Neuer Bestwert · ${valKg ? `${valKg} kg × ` : ''}${valReps}${isTimed ? ' Sek.' : ''}`, 'ok');
      } else {
        const typeLabel = customType === 'warmup' ? 'Warm-up' : customType === 'drop' ? 'Drop-Set' : customType === 'failure' ? 'Versagen-Satz' : `Arbeitssatz ${doneSets + 1}`;
        showToast(`${typeLabel} gespeichert`, 'ok');
      }
    }
    onAfterSet?.(customType, restSec);
  }

  function handleNoteChange(v) {
    setNote(v);
    pendingNote.current = v;
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => {
      pendingNote.current = null;
      saveNote(day.id, ex.id, v);
    }, 600);
  }

  function flushNoteNow() {
    if (noteTimer.current) {
      clearTimeout(noteTimer.current);
      noteTimer.current = null;
    }
    if (pendingNote.current !== null) {
      const v = pendingNote.current;
      pendingNote.current = null;
      saveNote(day.id, ex.id, v);
    }
  }

  async function saveEditedSet() {
    if (!editingSet?.id || editingSet.id < 0) {
      showToast('Satz wird noch synchronisiert — kurz warten', 'err');
      return;
    }
    const ok = await updateLogSet(editingSet.id, {
      kg: Number(editingSet.kg) || 0,
      reps: Math.round(Number(editingSet.reps) || 0),
      setType: editingSet.setType,
      rir: editingSet.setType === 'warmup' || isTimed ? null : (editingSet.setType === 'failure' ? 0 : editingSet.rir),
    });
    if (ok) setEditingSet(null);
  }

  async function removeEditedSet() {
    if (!editingSet?.id || editingSet.id < 0) return;
    const ok = await deleteLogSet(editingSet.id);
    if (ok) setEditingSet(null);
  }

  const prevTop = topSet(prevSess);
  const nextPrevSet = prevSets[doneSets] || null;
  const complete = doneSets >= planned;
  const thumb = thumbForExercise(effectiveEx);
  const cueText = target
    ? `Ziel ${target.kg > 0 ? `${target.kg}×` : ''}${target.reps}`
    : prevTop
      ? `Best ${prevTop.kg > 0 ? `${prevTop.kg}×` : ''}${prevTop.reps}`
      : null;
  let wuNum = 0, workNum = 0, dropNum = 0, failNum = 0;

  return (
    <article className={`ex-card${complete ? ' complete' : ''}${expanded ? ' expanded' : ''}${compactWorkout ? ' compact' : ''}`}>
      <div className="ex-hdr">
        <button
          type="button"
          className="ex-toggle"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          <span className="ex-thumb" aria-hidden="true">
            {thumb ? (
              <img src={thumb} alt="" aria-hidden="true" className="ex-thumb-img" />
            ) : (
              <IconDumbbell width={20} height={20} strokeWidth={1.7} aria-hidden="true" />
            )}
          </span>

          <span className="ex-info">
            <span className="ex-name-row">
              {supersetLabel && <span className="ss-badge">{supersetLabel}</span>}
              <span className="ex-name">{displayName}</span>
            </span>
            <span className="ex-sub num">
              {planned} × {ex.reps} · {restSec}s
            </span>
            {(muscle || swapOverride || cueText) && (
              <span className="ex-badges">
                {muscle && <span className="ex-badge">{muscle}</span>}
                {swapOverride && <span className="ex-badge acc">Getauscht</span>}
                {cueText && <span className="ex-cue num">{cueText}</span>}
              </span>
            )}
          </span>

          <span className="ex-hdr-right">
            <span className={`ex-status-pill num${complete ? ' done' : doneSets > 0 ? ' partial' : ''}`}>
              {complete && <IconCheck width={11} height={11} strokeWidth={2.6} aria-hidden="true" />}
              {doneSets}/{planned}
            </span>
            <IconChevronDown
              width={16}
              height={16}
              strokeWidth={1.9}
              aria-hidden="true"
              className={`ex-chevron${expanded ? ' open' : ''}`}
            />
          </span>
        </button>
      </div>

      {expanded && (
        <div className="ex-body">
          {/* Zone 1: Ziel & bisherige Sätze */}
          {target && (
            <div className="target-bar">
              <div>
                <span className="target-lbl">Ziel ({target.note}): </span>
                <strong>
                  {target.kg > 0 ? `${target.kg} kg × ` : ''}{target.reps}{isTimed ? ' Sek.' : ' Wdh'}
                </strong>
              </div>
              {prevTop && (
                <span className="card-meta num">
                  {fmtShort(prevSess.date)}: {prevTop.kg > 0 ? `${prevTop.kg}×` : ''}{prevTop.reps}
                </span>
              )}
            </div>
          )}

          {/* Hevy-style compact set table with "Vorher" comparison column */}
          {(allDateSets.length > 0 || nextPrevSet) && (
            <div>
              <div className={`set-tbl-head prev${hideRir ? ' no-rir' : ''}`}>
                <span>Satz</span>
                <span>Vorher</span>
                <span>{isTimed ? 'Zusatz' : 'Gewicht'}</span>
                <span>{isTimed ? 'Sek.' : 'Wdh'}</span>
                {!hideRir && <span>RIR</span>}
                <span className="sr-only">Bearbeiten</span>
              </div>
              {allDateSets.map((s, idx) => {
                const rawType = s.setType ?? s.set_type ?? 'working';
                const isWu = !isWorkingSet(s);
                const wIndex = isWu ? -1 : workNum;
                const label = rawType === 'warmup'
                  ? `W${++wuNum}`
                  : rawType === 'drop'
                    ? `D${++dropNum}`
                    : rawType === 'failure'
                      ? `F${++failNum}`
                      : `S${++workNum}`;
                if (rawType === 'drop' || rawType === 'failure') workNum += 1;
                const badgeCls = rawType === 'warmup' ? ' wu' : rawType === 'drop' ? ' drop' : rawType === 'failure' ? ' fail' : '';
                const prevMatch = !isWu ? prevSets[wIndex] : null;
                return (
                  <button
                    key={s.id ?? idx}
                    type="button"
                    className={`set-tbl-row prev${hideRir ? ' no-rir' : ''}${isWu ? ' wu' : ''}`}
                    onClick={() => setEditingSet({
                      id: s.id, kg: s.kg, reps: s.reps,
                      setType: rawType,
                      rir: s.rir ?? (rawType === 'failure' ? 0 : 2),
                    })}
                    aria-label={`Satz ${label} bearbeiten: ${s.kg} kg mal ${s.reps}`}
                  >
                    <span className={`set-badge${badgeCls}`}>{label}</span>
                    <span className="num set-prev">
                      {prevMatch ? `${prevMatch.kg > 0 ? `${prevMatch.kg}×` : ''}${prevMatch.reps}` : '—'}
                    </span>
                    <span className="num">{s.kg > 0 ? `${s.kg} kg` : 'KG'}</span>
                    <span className="num">{s.reps}{isTimed ? ' s' : ''}</span>
                    {!hideRir && <span className="num" style={{ color: 'var(--ink-3)' }}>{isWu || isTimed ? '—' : (s.rir ?? (rawType === 'failure' ? 0 : '—'))}</span>}
                    <span className="set-edit-hint" aria-hidden="true">
                      <IconEdit width={14} height={14} strokeWidth={1.8} />
                    </span>
                  </button>
                );
              })}
              {/* Subtle preview row for the NEXT set's previous benchmark */}
              {nextPrevSet && doneSets < planned && (
                <div className={`set-tbl-row prev ghost${hideRir ? ' no-rir' : ''}`} aria-hidden="true">
                  <span className="set-badge wu">S{doneSets + 1}</span>
                  <span className="num set-prev">
                    {nextPrevSet.kg > 0 ? `${nextPrevSet.kg}×` : ''}{nextPrevSet.reps}
                  </span>
                  <span className="num" style={{ color: 'var(--ink-3)' }}>Nächster</span>
                  <span />
                  {!hideRir && <span />}
                  <span />
                </div>
              )}
            </div>
          )}

          {/* Inline individual set editor */}
          {editingSet && (
            <div className="set-editor" role="region" aria-label="Satz bearbeiten">
              <div className="card-meta" style={{ fontWeight: 600, color: 'var(--ink-1)' }}>Satz korrigieren</div>
              <div className="set-editor-row">
                <label className="field">
                  <span className="field-lbl">Gewicht (kg)</span>
                  <input className="field-input" type="number" inputMode="decimal" step="0.5" min="0" max="1000"
                    value={editingSet.kg} onChange={e => setEditingSet(s => ({ ...s, kg: e.target.value }))} />
                </label>
                <label className="field">
                  <span className="field-lbl">{isTimed ? 'Sekunden' : 'Wiederholungen'}</span>
                  <input className="field-input" type="number" inputMode="numeric" step="1" min="0" max="1000"
                    value={editingSet.reps} onChange={e => setEditingSet(s => ({ ...s, reps: e.target.value }))} />
                </label>
              </div>
              <div className="mini-seg" role="group" aria-label="Satz-Typ ändern">
                {[
                  { key: 'warmup', lbl: 'Warm-up' },
                  { key: 'working', lbl: 'Arbeit' },
                  { key: 'drop', lbl: 'Drop' },
                  { key: 'failure', lbl: 'Versagen' },
                ].map(t => (
                  <button
                    key={t.key}
                    type="button"
                    className={editingSet.setType === t.key ? 'on' : ''}
                    onClick={() => setEditingSet(s => ({ ...s, setType: t.key }))}
                  >
                    {t.lbl}
                  </button>
                ))}
              </div>
              <div className="set-editor-acts">
                <button type="button" className="btn-danger" onClick={removeEditedSet} aria-label="Diesen Satz löschen">
                  <IconTrash width={15} height={15} strokeWidth={1.8} aria-hidden="true" /> Löschen
                </button>
                <button type="button" className="btn-secondary" onClick={() => setEditingSet(null)}>Abbrechen</button>
                <button type="button" className="btn-primary" style={{ width: 'auto' }} onClick={saveEditedSet}>Speichern</button>
              </div>
            </div>
          )}

          {/* Zone 2: Satz erfassen */}
          <div className="ex-zone">
            <div className="ctrl-bar">
              <div className="mini-seg" role="group" aria-label="Satz-Typ">
                <button type="button" className={setType === 'warmup' ? 'on' : ''} onClick={() => setSetType('warmup')}>
                  W
                </button>
                <button type="button" className={`acc${setType === 'working' ? ' on' : ''}`} onClick={() => setSetType('working')}>
                  Arbeit
                </button>
                <button type="button" className={setType === 'drop' ? 'on' : ''} onClick={() => setSetType('drop')}>
                  Drop
                </button>
                <button type="button" className={`acc${setType === 'failure' ? ' on' : ''}`} onClick={() => setSetType('failure')}>
                  Versagen
                </button>
              </div>

              {!hideRir && (setType === 'working' || setType === 'drop') && !isTimed && (
                <div className="mini-seg" role="group" aria-label="Wiederholungen in Reserve (RIR)">
                  {[0, 1, 2, 3].map(v => (
                    <button
                      key={v}
                      type="button"
                      className={rir === v ? 'on' : ''}
                      onClick={() => setRir(v)}
                    >
                      {v === 3 ? 'RIR 3+' : `RIR ${v}`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="steppers">
              <Stepper
                label={ex.mode === 'bodyweight_plus' ? 'Zusatz (kg)' : isTimed ? 'Zusatz (kg)' : 'Gewicht (kg)'}
                value={kg}
                onChange={setKg}
                step={stepKg}
                min={0}
                max={1000}
              />
              <Stepper
                label={isTimed ? 'Sekunden' : 'Wiederholungen'}
                value={reps}
                onChange={setReps}
                step={isTimed ? 5 : 1}
                min={0}
                max={1000}
              />
            </div>

            {(liveE1rm !== null || prevBest?.e1rm > 0) && (
              <div className="e1rm-strip">
                <span>
                  {liveE1rm !== null ? (
                    <>e1RM <strong className="num" style={{ color: isLivePR ? 'var(--acc)' : 'var(--ink-1)' }}>{liveE1rm.toLocaleString('de-DE')} kg</strong></>
                  ) : (
                    <span style={{ color: 'var(--ink-3)' }}>e1RM ab 1–12 Wdh</span>
                  )}
                  {isLivePR && <span className="pill ok" style={{ marginLeft: 6 }}>PR</span>}
                </span>
                {prevBest?.e1rm > 0 && (
                  <span className="card-meta num">
                    Best: {Math.round(prevBest.e1rm * 10) / 10} kg
                  </span>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              {isTimed && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setHoldSec(holdSec !== null ? null : Math.max(10, Number(reps) || 45))}
                >
                  {holdSec !== null ? `Stopp (${holdSec}s)` : `Timer ${reps || 45}s`}
                </button>
              )}
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={() => doLog(kg, reps)}>
                <IconCheck width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                {setType === 'warmup'
                  ? 'Warm-up speichern'
                  : setType === 'drop'
                    ? 'Drop-Set speichern'
                    : setType === 'failure'
                      ? `Versagen speichern · ${restSec}s Pause`
                      : `Satz speichern · ${restSec}s Pause`}
              </button>
            </div>
          </div>

          {/* Zone 3: Werkzeuge & Notiz */}
          <div className="ex-zone">
            <div className="ex-zone-head">Werkzeuge &amp; Notiz</div>
            <div className="helper-row">
              {nextPrevSet && (
                <button
                  type="button"
                  className="helper-pill"
                  onClick={() => {
                    setKg(nextPrevSet.kg ?? 0);
                    setReps(nextPrevSet.reps ?? lo);
                    showToast(`Vorher übernommen: ${nextPrevSet.kg > 0 ? `${nextPrevSet.kg} kg × ` : ''}${nextPrevSet.reps}`, 'ok');
                  }}
                >
                  Vorher
                </button>
              )}
              {warmups.length > 0 && (
                <button
                  type="button"
                  className={`helper-pill${helperTool === 'warmup' ? ' on' : ''}`}
                  onClick={() => setHelperTool(t => (t === 'warmup' ? null : 'warmup'))}
                >
                  Warm-up
                </button>
              )}
              {plateCalc && (
                <button
                  type="button"
                  className={`helper-pill${helperTool === 'plates' ? ' on' : ''}`}
                  onClick={() => setHelperTool(t => (t === 'plates' ? null : 'plates'))}
                >
                  Scheiben
                </button>
              )}
              {data.history.length > 0 && (
                <button
                  type="button"
                  className={`helper-pill${helperTool === 'history' ? ' on' : ''}`}
                  onClick={() => setHelperTool(t => (t === 'history' ? null : 'history'))}
                >
                  Verlauf
                </button>
              )}
              <button
                type="button"
                className={`helper-pill${helperTool === 'rest' || restOverride !== null ? ' on' : ''}`}
                onClick={() => setHelperTool(t => (t === 'rest' ? null : 'rest'))}
              >
                Pause {restSec}s
              </button>
              {onSwapToday && (
                <button
                  type="button"
                  className={`helper-pill${helperTool === 'swap' || swapOverride ? ' on' : ''}`}
                  onClick={() => setHelperTool(t => (t === 'swap' ? null : 'swap'))}
                >
                  <IconRefresh width={12} height={12} strokeWidth={2} aria-hidden="true" />
                  {swapOverride ? 'Getauscht' : 'Tauschen'}
                </button>
              )}
              {allDateSets.length > 0 && (
                <button
                  type="button"
                  className="helper-pill"
                  onClick={async () => {
                    await undoSet(day.id, ex.id, activeDate);
                    showToast('Letzter Satz rückgängig gemacht');
                  }}
                >
                  Rückgängig
                </button>
              )}
            </div>

            {helperTool === 'rest' && (
              <div className="helper-box">
                <div className="card-meta" style={{ marginBottom: 6 }}>Pausenzeit für diese Übung:</div>
                <div className="swap-list">
                  {[60, 90, 120, 150, 180].map(sec => (
                    <button
                      key={sec}
                      type="button"
                      className={`swap-chip${restSec === sec ? ' orig' : ''}`}
                      onClick={() => { setRestOverride(sec); setHelperTool(null); }}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            )}

            {helperTool === 'warmup' && warmups.length > 0 && (
              <div className="helper-box">
                <div className="card-meta" style={{ marginBottom: 6 }}>Empfohlener Ramp-Up auf {numKg} kg:</div>
                <div className="wu-list">
                  {warmups.map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      className="wu-chip"
                      onClick={() => doLog(w.kg, w.reps, 'warmup', null)}
                    >
                      <span className="num"><strong>{w.kg} kg</strong> × {w.reps}</span>
                      <span className="card-meta">{w.label} · + W</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {helperTool === 'plates' && plateCalc && (
              <div className="helper-box">
                <div className="card-meta" style={{ marginBottom: 6 }}>
                  {plateCalc.barKg} kg Langhantel · pro Seite für <strong className="num" style={{ color: 'var(--ink-1)' }}>{numKg} kg</strong>:
                </div>
                {plateCalc.perSide.length > 0 ? (
                  <div className="plate-row">
                    {plateCalc.perSide.map((p, i) => (
                      <span key={i} className={`plate-pill p-${String(p).replace('.', '_')}`}>{p}</span>
                    ))}
                    {plateCalc.remainder > 0 && (
                      <span className="card-meta">(+{plateCalc.remainder} kg Rest/Seite)</span>
                    )}
                  </div>
                ) : (
                  <div className="card-meta">Nur leere Stange (20 kg)</div>
                )}
              </div>
            )}

            {helperTool === 'history' && data.history.length > 0 && (() => {
              const recentHist = [...data.history].slice(0, 5);
              const sparkVals = [...recentHist].reverse().map(h => {
                const ws = workingSetsOf(h.sets);
                let best = 0;
                for (const s of ws) {
                  const e = s.kg > 0 ? s.kg * (1 + Math.min(12, s.reps || 0) / 30) : (s.reps || 0);
                  if (e > best) best = e;
                }
                return Math.round(best * 10) / 10;
              });
              return (
                <div className="helper-box">
                  <div className="card-head" style={{ marginBottom: 6 }}>
                    <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 600 }}>Letzte {recentHist.length} Einheiten</span>
                    {prevBest?.e1rm > 0 && (
                      <span className="card-meta num">Best: {Math.round(prevBest.e1rm * 10) / 10} kg e1RM</span>
                    )}
                  </div>
                  {sparkVals.length >= 2 && (
                    <div style={{ marginBottom: 6 }}>
                      <Sparkline values={sparkVals} color="var(--acc)" />
                    </div>
                  )}
                  <div className="ex-hist-list">
                    {recentHist.map(h => {
                      const ws = workingSetsOf(h.sets);
                      const vol = Math.round(ws.reduce((a, s) => a + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0));
                      const setText = ws.map(s => `${s.kg > 0 ? `${s.kg}×` : ''}${s.reps}`).join(' · ');
                      return (
                        <div key={h.date} className="ex-hist-row">
                          <span className="card-meta num" style={{ minWidth: 42 }}>{fmtShort(h.date)}</span>
                          <span className="num" style={{ flex: 1, fontSize: 12, color: 'var(--ink-1)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {setText || 'Nur Warm-up'}
                          </span>
                          {vol > 0 && <span className="card-meta num">{vol} kg</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {helperTool === 'swap' && onSwapToday && (
              <div className="helper-box">
                <div className="card-meta" style={{ marginBottom: 6 }}>
                  Gerät besetzt? Alternative nur für heute ({muscle}):
                </div>
                <div className="swap-list">
                  {swapOverride && (
                    <button
                      type="button"
                      className="swap-chip orig"
                      onClick={() => { onSwapToday(null); setHelperTool(null); }}
                    >
                      Original: {ex.name}
                    </button>
                  )}
                  {alternatives.map(alt => (
                    <button
                      key={alt.name}
                      type="button"
                      className="swap-chip"
                      onClick={() => { onSwapToday(alt.name); setHelperTool(null); }}
                    >
                      {alt.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {ex.tip && <div className="tip-box">{ex.tip}</div>}

            <label className="field">
              <span className="sr-only">Notiz zu {displayName}</span>
              <textarea
                className="log-note"
                rows={2}
                value={note}
                onChange={e => handleNoteChange(e.target.value)}
                onBlur={flushNoteNow}
                placeholder="Notiz (z. B. Bank-Stufe, Griff, Technik)…"
              />
            </label>
          </div>
        </div>
      )}
    </article>
  );
}
