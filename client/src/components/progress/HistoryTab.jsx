import { useState } from 'react';
import { fmtLong, fmtNum, fmtShort } from '../../util.js';
import CalendarView from '../CalendarView.jsx';

export default function HistoryTab({ data, workouts, userId, plan }) {
  const [open, setOpen] = useState(null);

  return (
    <>
      <div className="sec-hdr"><span className="sec-title">Kalender</span></div>
      <CalendarView userId={userId} plan={plan} />

      <div className="sec-hdr">
        <span className="sec-title">Rekord-Verlauf</span>
        <span className="sec-note">{data.prCount} gesamt</span>
      </div>
      <div className="rank-card">
        {!data.prs.length ? (
          <div className="recent-empty">Noch keine Rekorde. Der erste geloggte Satz jeder Übung startet die Zählung.</div>
        ) : data.prs.map((p, i) => (
          <div key={`${p.date}-${p.exerciseId}-${i}`} className="pr-row" style={{ '--c': p.color }}>
            <div className="pr-row-dot" />
            <div className="rank-main">
              <div className="rank-name">{p.name}</div>
              <div className="rank-sub">
                {fmtShort(p.date)}
                {p.set && ` · ${p.set.kg} kg × ${p.set.reps}`}
                {p.isFirst ? ' · Startwert' : ` · vorher ${p.previous} ${p.unit}`}
              </div>
            </div>
            <div className="pr-row-val">
              {p.value}<span className="pr-row-unit">{p.unit}</span>
              {!p.isFirst && <div className="pr-row-delta">+{p.delta}</div>}
            </div>
          </div>
        ))}
      </div>

      <div className="sec-hdr">
        <span className="sec-title">Jedes Workout</span>
        <span className="sec-note">{workouts.total} Sessions</span>
      </div>
      <div className="rank-card">
        {!workouts.workouts.length ? (
          <div className="recent-empty">Noch keine Workouts geloggt.</div>
        ) : workouts.workouts.map(w => {
          const key = `${w.date}|${w.dayId}`;
          const isOpen = open === key;
          return (
            <div key={key} className={`wo-card${isOpen ? ' open' : ''}`} style={{ '--c': w.color }}>
              <button className="wo-head" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
                <div className="wo-dot" />
                <div className="wo-main">
                  <div className="wo-name">{w.dayName}</div>
                  <div className="wo-sub">
                    {fmtLong(w.date)} · {w.sets} Sätze · {w.reps} Wdh
                    {w.minutes ? ` · ${w.minutes} Min` : ''}
                  </div>
                </div>
                <div className="wo-vol">{fmtNum(w.volume)}<span className="wo-vol-unit">kg</span></div>
              </button>
              {isOpen && (
                <div className="wo-body">
                  {w.exercises.map(ex => (
                    <div key={ex.exerciseId} className="wo-ex">
                      <div className="wo-ex-top">
                        <span className="wo-ex-name">{ex.name}</span>
                        {ex.e1rm != null && <span className="wo-ex-e1rm">e1RM {ex.e1rm} kg</span>}
                      </div>
                      <div className="wo-sets">
                        {ex.sets.map((s, i) => (
                          <span key={i} className="set-chip">
                            {i + 1}·{s.kg > 0 ? `${s.kg}kg` : ''}{s.reps > 0 ? `×${s.reps}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
