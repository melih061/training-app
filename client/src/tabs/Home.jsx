import { useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { DE, DE_FULL, todayISO, todayPlanEntry, planDoneOn, dayColorMap } from '../util.js';
import { QUOTES } from '../data/nutrition.js';

const READINESS_KEYS = [
  { id: 'protein', name: 'Protein', sub: 'Ziel erreicht' },
  { id: 'steps', name: 'Schritte', sub: '8.000+' },
  { id: 'water', name: 'Wasser', sub: '3.5L' },
  { id: 'sleep', name: 'Schlaf', sub: '8h' },
];

export default function Home({ onStartToday, onViewPlan }) {
  const { state, setHabit, saveWeek } = useApp();
  const { user, plan, week, weights, habits, streak, sessions } = state;
  const [weekEdit, setWeekEdit] = useState(false);

  const now = new Date();
  const dow = now.getDay();
  const today = todayISO();
  const entry = todayPlanEntry(week);
  const colorMap = dayColorMap(plan);
  const day = entry && plan.find(d => d.id === entry.id);

  const currentWeight = weights[0]?.kg ?? user.startWeight ?? null;
  const startWeight = user.startWeight;
  /* signed delta against the start weight — clamping at 0 used to render "−0.0"
     and hid the fact that the weight went up */
  const deltaKg = startWeight && currentWeight ? +(currentWeight - startWeight).toFixed(1) : null;
  const deltaLabel = deltaKg === null ? '–' : deltaKg === 0 ? '±0.0' : `${deltaKg < 0 ? '−' : '+'}${Math.abs(deltaKg).toFixed(1)}`;

  const thisMonday = new Date(now);
  thisMonday.setDate(now.getDate() - ((dow + 6) % 7));

  const keys = entry?.id === 'rest' ? [...READINESS_KEYS, { id: 'recovery', name: 'Recovery', sub: 'locker bleiben' }] : READINESS_KEYS;
  const todayHabits = habits[today] || {};
  const doneCount = keys.filter(k => todayHabits[k.id]).length;
  const pct = Math.round((doneCount / keys.length) * 100);
  const copy = pct >= 75 ? 'Bereit. Heute nur sauber ausführen.' : pct >= 40 ? 'Solide Basis. Noch ein Punkt macht den Tag rund.' : 'Erst Basics sichern, dann Leistung erzwingen.';

  /* week runs Mon–Sun; Sunday used to be dropped, so a Sunday training day was
     invisible in the rings and never counted towards the weekly target */
  const weekEntries = week.map((w, i) => {
    const d = new Date(thisMonday);
    d.setDate(thisMonday.getDate() + i);
    return { ...w, date: d, dateKey: d.toLocaleDateString('sv-SE') };
  });
  const trainingEntries = weekEntries.filter(w => w.id !== 'rest');
  const weekTarget = trainingEntries.length;
  const weekDone = trainingEntries.filter(w => planDoneOn(state.logs, plan, habits, w, w.dateKey)).length;

  const q = QUOTES[dow % QUOTES.length];

  return (
    <section className="pane">
      <div className="sg">
        {/* HERO */}
        {day ? (
          <div className="today-hero" style={{ background: day.grad }}>
            <div className="hero-content">
              <div className="hero-eyebrow">Heute · {DE_FULL[dow]}</div>
              <div className="hero-day-name">{day.name}</div>
              <div className="hero-focus">{day.focus}</div>
              <div className="hero-meta">
                <div className="hero-chip"><span>{day.sets} Sätze</span></div>
                <div className="hero-chip"><span>~{day.mins} Min</span></div>
                <div className="hero-chip"><span>{day.exercises.length} Übungen</span></div>
              </div>
              <div className="hero-actions">
                <button className="primary-cta" onClick={() => onStartToday(day.id)}>Heute starten</button>
                <button className="ghost-cta" onClick={() => onViewPlan(day.id)}>Plan ansehen</button>
              </div>
            </div>
          </div>
        ) : entry?.id === 'cardio' ? (
          <div className="today-hero" style={{ background: 'linear-gradient(135deg,#0a1e2e 0%,#0a3a5a 100%)' }}>
            <div className="hero-content">
              <div className="hero-eyebrow">Heute · {DE_FULL[dow]}</div>
              <div className="hero-day-name" style={{ color: '#32ADE6' }}>CARDIO</div>
              <div className="hero-focus">30–40 Min Zone 2 Joggen</div>
              <div className="hero-meta"><div className="hero-chip"><span>Zone 2</span></div><div className="hero-chip"><span>8.000 Schritte</span></div></div>
              <div className="hero-actions">
                <button className="primary-cta" onClick={() => setHabit(today, 'steps', !todayHabits.steps)}>Schritte abhaken</button>
                <button className="ghost-cta" onClick={() => setHabit(today, 'recovery', !todayHabits.recovery)}>Recovery setzen</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="today-hero" style={{ background: 'linear-gradient(135deg,#0e0e0e 0%,#1a1a1a 100%)' }}>
            <div className="hero-content">
              <div className="hero-eyebrow" style={{ color: 'rgba(255,255,255,0.35)' }}>Heute · {DE_FULL[dow]}</div>
              <div className="hero-day-name" style={{ color: 'rgba(255,255,255,0.3)' }}>REST DAY</div>
              <div className="hero-focus" style={{ color: 'rgba(255,255,255,0.4)' }}>Regeneration · 8.000 Schritte</div>
              <div className="hero-actions">
                <button className="primary-cta" onClick={() => setHabit(today, 'recovery', !todayHabits.recovery)}>Recovery abhaken</button>
                <button className="ghost-cta" onClick={() => setHabit(today, 'steps', !todayHabits.steps)}>Schritte setzen</button>
              </div>
            </div>
          </div>
        )}

        {/* STAT GRID */}
        <div className="stat-grid">
          <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--green)' }} /><div className="stat-val">{currentWeight ?? '–'}<span className="stat-unit">kg</span></div><div className="stat-lbl">Aktuell</div></div>
          <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--acc)' }} /><div className="stat-val">{deltaLabel}<span className="stat-unit">kg</span></div><div className="stat-lbl">{deltaKg !== null && deltaKg > 0 ? 'Zugenommen' : 'Verloren'}</div></div>
          <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--pink)' }} /><div className="stat-val">{sessions.length}</div><div className="stat-lbl">Sessions</div></div>
          <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--purple)' }} /><div className="stat-val">{user.goalWeight ?? '–'}<span className="stat-unit">kg</span></div><div className="stat-lbl">Zielgewicht</div></div>
        </div>

        {/* READINESS */}
        <div className="today-panel">
          <div className="readiness-top">
            <div>
              <div className="sec-label" style={{ marginBottom: 3, padding: 0 }}>Daily Readiness</div>
              <div className="readiness-score">{pct}%</div>
            </div>
            <div className="readiness-copy">{copy}</div>
          </div>
          <div className="readiness-meter"><div className="readiness-fill" style={{ width: `${pct}%` }} /></div>
          <div className="habit-grid">
            {keys.map(k => (
              <button key={k.id} className={`habit-btn${todayHabits[k.id] ? ' done' : ''}`}
                onClick={() => setHabit(today, k.id, !todayHabits[k.id])} aria-pressed={!!todayHabits[k.id]}>
                <span className="habit-mark">✓</span>
                <span className="habit-text"><span className="habit-name">{k.name}</span><span className="habit-sub">{k.sub}</span></span>
              </button>
            ))}
          </div>
        </div>

        {/* WEEK RINGS */}
        <div className="week-card">
          <div className="week-header">
            <div><div className="week-title">Diese Woche</div><div className="week-sub">Nur echte Logs zählen</div></div>
            <div className="week-pct">{weekDone}/{weekTarget}</div>
          </div>
          <div className="week-days">
            {weekEntries.map(w => {
              const isToday = w.dateKey === today;
              const c = colorMap[w.id] || colorMap.rest;
              const isDone = planDoneOn(state.logs, plan, habits, w, w.dateKey);
              const r = 14, circ = 2 * Math.PI * r;
              const dash = (isDone ? 1 : isToday ? 0.5 : 0) * circ;
              const icons = { cardio: 'C', rest: 'R' };
              const dayDef = plan.find(pd => pd.id === w.id);
              const icon = icons[w.id] || dayDef?.abbr || '·';
              const label = isDone ? 'erledigt' : isToday ? 'heute offen' : 'offen';
              return (
                <div key={w.dow} className={`wd${isToday ? ' today' : ''}${isDone ? ' done' : ''}`}
                  title={`${DE[w.dow]} · ${c.label} · ${label}`}>
                  <div className="wd-ring">
                    <svg viewBox="0 0 34 34" aria-hidden="true">
                      <circle className="ring-bg" cx="17" cy="17" r={r} />
                      {/* a zero-length dash with a round cap still paints a dot */}
                      {dash > 0 && (
                        <circle className="ring-fill" cx="17" cy="17" r={r} stroke={c.color}
                          strokeDasharray={`${dash} ${circ}`} />
                      )}
                    </svg>
                    <div className="wd-icon">{icon}</div>
                  </div>
                  <div className="wd-label">{DE[w.dow]}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* WEEKLY SCHEDULE */}
        <div className="sec-hdr">
          <span className="sec-title">Wochenplan</span>
          <button className="sec-action" onClick={() => setWeekEdit(!weekEdit)}>{weekEdit ? '✓ Fertig' : '✎ Bearbeiten'}</button>
        </div>
        <div className="sched-list">
          {weekEntries.map((w, i) => {
            const d = w.date;
            const isToday = w.dateKey === today;
            const c = colorMap[w.id] || colorMap.rest;
            const labels = { cardio: 'Zone 2 Joggen · 8k Schritte', rest: 'Aktive Erholung' };
            const dayDef = plan.find(pd => pd.id === w.id);
            const sub = labels[w.id] || dayDef?.focus || '';
            if (weekEdit) {
              return (
                <div key={w.dow} className="sched-row edit">
                  <div className="sched-day-col"><div className="sched-dow">{DE[w.dow]}</div><div className="sched-date">{d.getDate()}</div></div>
                  <div className="sched-dot" style={{ background: c.color }} />
                  <select className="str-select sched-select" value={w.id} onChange={e => {
                    const next = week.map((x, xi) => (xi === i ? { dow: x.dow, id: e.target.value } : x));
                    saveWeek(next);
                  }}>
                    {plan.map(d2 => <option key={d2.id} value={d2.id}>{d2.name}</option>)}
                    <option value="cardio">Cardio</option>
                    <option value="rest">Rest</option>
                  </select>
                </div>
              );
            }
            return (
              <button key={w.dow} className={`sched-row${isToday ? ' is-today' : ''}`}
                onClick={() => { if (w.id !== 'rest' && w.id !== 'cardio') onViewPlan(w.id); }}>
                <div className="sched-day-col"><div className="sched-dow">{DE[w.dow]}</div><div className="sched-date">{d.getDate()}</div></div>
                <div className="sched-dot" style={{ background: c.color }} />
                <div className="sched-info"><div className="sched-name">{c.label}</div><div className="sched-sub">{sub}</div></div>
                {isToday && <div className="sched-badge">Heute</div>}
              </button>
            );
          })}
        </div>

        {/* QUOTE */}
        <div className="quote-card">
          <div className="quote-text">{q.text}</div>
          <div className="quote-author">{q.author}</div>
        </div>
      </div>
    </section>
  );
}
