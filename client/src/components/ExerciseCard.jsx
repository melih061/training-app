import { useEffect, useRef, useState } from 'react';
import { exData, sessionOn, topSet, lastLoggedSet, allTimeMax, fmtShort, progressionTarget, restSecsFor } from '../util.js';
import { useApp } from '../state/AppState.jsx';
import Stepper from './Stepper.jsx';
import Sparkline from './Sparkline.jsx';
import { DeltaChip } from './Delta.jsx';
import { IconChevronDown } from './Icons.jsx';

export default function ExerciseCard({
  day, ex, index, logs, today, expanded, onToggleExpand, restState, setRestState,
}) {
  const { logSet, undoSet, saveNote, showToast } = useApp();
  const data = exData(logs, day.id, ex.id);
  const session = sessionOn(logs, day.id, ex.id, today);
  const doneSets = session?.sets.length || 0;
  const targetSets = parseInt(ex.sets) || 0;
  const isDone = doneSets > 0;
  const last = lastLoggedSet(logs, day.id, ex.id);
  const best = allTimeMax(logs, day.id, ex.id);
  const target = !doneSets ? progressionTarget(logs, day.id, ex, today) : null;

  const preset = last || target;
  const [kg, setKg] = useState(preset?.kg ?? 0);
  const [reps, setReps] = useState(preset?.reps ?? 0);
  const [note, setNote] = useState(data.note || '');
  const noteTimer = useRef(null);

  useEffect(() => { setNote(data.note || ''); }, [data.note]);

  /* the chip stays after the countdown ends so it can say "ready" — keying the
     timer off `until > now` used to make it disappear the moment it hit 0 */
  const restActive = restState.exId === ex.id && restState.until > 0;
  const [, force] = useState(0);
  const restLeft = restActive ? Math.max(0, Math.ceil((restState.until - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (!restActive || restLeft <= 0) return;
    const iv = setInterval(() => force(x => x + 1), 250);
    return () => clearInterval(iv);
  }, [restActive, restLeft]);

  function doLog(logKg, logReps) {
    if (!logKg && !logReps) { showToast('Gewicht oder Wdh eingeben'); return; }
    const prevMax = best;
    logSet(day.id, ex.id, logKg, logReps);
    if (logKg > 0 && prevMax && logKg > prevMax.kg) showToast(`Neuer PR: ${logKg} kg 🏆`, 'pr');
    else showToast(`Satz ${doneSets + 1} gespeichert ✓`, 'ok');
    setRestState({ exId: ex.id, until: Date.now() + restSecsFor(ex) * 1000 });
  }

  function handleLog() { doLog(kg, reps); }

  /* header quick-log: 1 tap repeats the last logged set; no data yet just expands */
  function quickLog(e) {
    e.stopPropagation();
    if (!last || (!last.kg && !last.reps)) { if (!expanded) onToggleExpand(ex.id); return; }
    doLog(last.kg, last.reps);
  }

  function handleNoteChange(v) {
    setNote(v);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => saveNote(day.id, ex.id, v), 600);
  }

  const history = data.history.filter(h => h.date !== today).slice(0, 8);
  const lastSession = history[0] || null;
  const lastTop = topSet(lastSession);
  const todayTop = topSet(session);
  const sparkVals = [...history].reverse().map(h => topSet(h)?.kg || 0).filter(Boolean);

  return (
    <div className={`ex-card${isDone ? ' done' : ''}${expanded ? ' expanded' : ''}`} style={{ '--c': day.color }} id={`excard-${ex.id}`}>
      <div className="ex-hdr" role="button" tabIndex={0} aria-expanded={expanded}
        aria-label={`${ex.name}, ${doneSets} von ${ex.sets} Sätzen`}
        onClick={() => onToggleExpand(ex.id)}
        onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToggleExpand(ex.id); } }}>
        <span className="ex-num">{String(index + 1).padStart(2, '0')}</span>
        <span className="ex-inf">
          <span className="ex-name">{ex.name}</span>
          <span className="ex-sub">{ex.sets} × {ex.reps}</span>
          <span className="ex-dots">
            {Array.from({ length: targetSets }).map((_, i) => (
              <span key={i} className={`ex-dot${i < doneSets ? ' done' : ''}`} style={{ '--c': day.color }} />
            ))}
          </span>
        </span>
        <span className="ex-right">
          <span className="ex-reps-big">{ex.reps}</span>
          <span className="ex-sets-lbl">{doneSets > 0 ? `${doneSets}/` : ''}{ex.sets} Sätze</span>
          {best && <span className="ex-pr-badge">PR: {best.kg}kg</span>}
        </span>
        <button className="ex-log-btn" onClick={quickLog}
          aria-label={last ? `Letzten Satz wiederholen: ${last.kg} kg × ${last.reps}` : 'Satz eintragen'}>
          Log
        </button>
        <span className="ex-chev"><IconChevronDown /></span>
      </div>
      <div className="ex-body"><div className="ex-body-inner"><div className="ex-pad">
        {ex.tip && (
          <div className="tip-box" style={{ '--c': day.color }}>
            <div className="tip-label">Coach-Tipp</div>
            <div className="tip-text">{ex.tip}</div>
          </div>
        )}

        <div className="set-status">
          <span className="set-count" style={{ '--c': day.color }}>Satz {Math.min(doneSets + 1, targetSets || doneSets + 1)}/{targetSets || '–'}</span>
          <span className="set-chips">
            {session?.sets.map((s, i) => <span key={i} className="set-chip">{i + 1}·{s.kg > 0 ? s.kg + 'kg' : ''}{s.reps > 0 ? '×' + s.reps : ''}</span>)}
          </span>
          {doneSets > 0 && <button className="set-undo" onClick={() => undoSet(day.id, ex.id)} aria-label="Letzten Satz entfernen">⌫</button>}
        </div>

        {/* the one question that matters mid-set, answered before the input */}
        {(target || lastSession) && (
          <div className="vs-panel">
            {lastSession && (
              <div className="vs-col">
                <div className="vs-lbl">Letztes Mal</div>
                <div className="vs-val">{lastTop ? `${lastTop.kg} kg × ${lastTop.reps}` : '–'}</div>
                <div className="vs-sub">
                  {fmtShort(lastSession.date)} · {lastSession.sets.length} {lastSession.sets.length === 1 ? 'Satz' : 'Sätze'}
                </div>
              </div>
            )}
            {target && !doneSets && (
              <div className="vs-col target">
                <div className="vs-lbl">Ziel heute</div>
                <div className="vs-val accent">{target.kg} kg × {target.reps}</div>
                <div className="vs-sub">{target.note}</div>
              </div>
            )}
            {doneSets > 0 && todayTop && (
              <div className="vs-col target">
                <div className="vs-lbl">Heute</div>
                <div className="vs-val accent">{todayTop.kg} kg × {todayTop.reps}</div>
                <div className="vs-sub">
                  {lastTop
                    ? <DeltaChip value={Math.round((todayTop.kg - lastTop.kg) * 10) / 10} unit=" kg" />
                    : 'erster Eintrag'}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="stepper-grid">
          <Stepper label="Gewicht (kg)" value={kg} onChange={setKg} step={2.5} />
          <Stepper label="Wdh" value={reps} onChange={setReps} step={1} />
        </div>
        <button className="log-btn-big" onClick={handleLog}>✓ Satz loggen</button>

        {restActive && (
          <button className={`rest-chip show${restLeft <= 0 ? ' done' : ''}`} onClick={() => setRestState({ exId: null, until: 0 })}>
            {restLeft > 0
              ? `⏱ Pause ${Math.floor(restLeft / 60)}:${String(restLeft % 60).padStart(2, '0')} · tippen zum Überspringen`
              : 'Bereit für den nächsten Satz 💪'}
          </button>
        )}

        <textarea className="log-note" placeholder="Notiz..." value={note}
          onChange={e => handleNoteChange(e.target.value)} rows={1} />

        <div className="hist-section">
          <div className="hist-head">
            <div className="hist-title">Verlauf</div>
            {sparkVals.length >= 2 && <Sparkline values={sparkVals} color={day.color} />}
          </div>
          {!history.length ? (
            <div className="hist-empty">Noch kein Eintrag</div>
          ) : (
            <div className="hist-rows">
              {history.map((h, i) => {
                const t = topSet(h);
                const prevT = topSet(history[i + 1]);
                const delta = t && prevT && prevT.kg > 0 ? +(t.kg - prevT.kg).toFixed(1) : null;
                const isPR = best && t && t.kg === best.kg && h.date === best.date;
                return (
                  <div key={h.date} className="hist-row">
                    <span className="hist-date">{fmtShort(h.date)}</span>
                    <span className="hist-val">{t && t.kg > 0 ? `${t.kg}kg` : ''}{t && t.reps > 0 ? ` × ${t.reps}` : ''} <span className="hist-sets">· {h.sets.length} {h.sets.length === 1 ? 'Satz' : 'Sätze'}</span></span>
                    {isPR && <span className="hist-pr-tag">PR</span>}
                    {delta !== null && delta !== 0 && (
                      <span className={`hist-delta ${delta > 0 ? 'up' : 'dn'}`}>{delta > 0 ? '+' : ''}{delta}kg</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div></div></div>
    </div>
  );
}
