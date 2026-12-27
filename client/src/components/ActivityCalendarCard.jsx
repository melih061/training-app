import { useMemo, useState } from 'react';
import { isoOf, todayISO, workingSetsOf } from '../util.js';
import { IconCalendar } from './Icons.jsx';
import CalendarView from './CalendarView.jsx';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function toDateKey(raw) {
  if (!raw) return null;
  const s = String(raw);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

export default function ActivityCalendarCard({
  userId,
  plan,
  week = null,
  logs,
  sessions,
  activities,
  habits,
  today,
  onStartWorkout = null,
  onViewPlan = null,
}) {
  const [viewMode, setViewMode] = useState('month'); // 'month' | '3m'
  const todayKey = toDateKey(today) || todayISO();

  const { months, total3m, thisMonthCount } = useMemo(() => {
    const strong = new Set();
    const soft = new Set();

    // 1) Set logs with at least 1 working set
    if (logs && typeof logs === 'object') {
      for (const dayObj of Object.values(logs)) {
        if (!dayObj || typeof dayObj !== 'object') continue;
        for (const exObj of Object.values(dayObj)) {
          if (!exObj || !Array.isArray(exObj.history)) continue;
          for (const sess of exObj.history) {
            const key = toDateKey(sess?.date);
            if (key && workingSetsOf(sess?.sets).length > 0) strong.add(key);
          }
        }
      }
    }

    // 2) Logged workout sessions
    if (Array.isArray(sessions)) {
      for (const s of sessions) {
        const key = toDateKey(s?.date);
        if (key) strong.add(key);
      }
    }

    // 3) GPS activities / runs
    if (Array.isArray(activities)) {
      for (const a of activities) {
        const key = toDateKey(a?.date || a?.started_at || a?.startedAt);
        if (key) strong.add(key);
      }
    }

    // 4) Soft days from habits (excluding strong days)
    if (habits && typeof habits === 'object') {
      for (const [dateRaw, h] of Object.entries(habits)) {
        const key = toDateKey(dateRaw);
        if (!key || strong.has(key) || !h || typeof h !== 'object') continue;
        if (Object.values(h).some(Boolean)) soft.add(key);
      }
    }

    // Build last 3 calendar months ending with today's month
    const [tYear, tMo] = todayKey.split('-').map(Number);
    const built = [];
    const windowKeys = new Set();
    let currentMonthStrong = 0;

    for (let offset = -2; offset <= 0; offset++) {
      const ref = new Date(tYear, tMo - 1 + offset, 1);
      const y = ref.getFullYear();
      const m = ref.getMonth(); // 0-11
      const firstDow = (ref.getDay() + 6) % 7; // Mon=0..Sun=6
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const cells = [];

      for (let e = 0; e < firstDow; e++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) {
        const key = isoOf(new Date(y, m, d));
        windowKeys.add(key);
        const isStrong = strong.has(key);
        const isSoft = !isStrong && soft.has(key);
        if (offset === 0 && isStrong) currentMonthStrong += 1;
        cells.push({
          key,
          day: d,
          isStrong,
          isSoft,
          isToday: key === todayKey,
          isFuture: key > todayKey,
        });
      }

      built.push({
        id: `${y}-${String(m + 1).padStart(2, '0')}`,
        label: MONTHS_SHORT[m],
        year: y,
        cells,
      });
    }

    let active3m = 0;
    for (const k of windowKeys) {
      if (strong.has(k) || soft.has(k)) active3m += 1;
    }

    return {
      months: built,
      total3m: active3m,
      thisMonthCount: currentMonthStrong,
    };
  }, [logs, sessions, activities, habits, todayKey]);

  const monthTarget = Math.max(16, thisMonthCount);
  const ringR = 22;
  const ringC = 2 * Math.PI * ringR;
  const ringPct = Math.max(0, Math.min(1, monthTarget > 0 ? thisMonthCount / monthTarget : 0));
  const ringOffset = ringC * (1 - ringPct);

  return (
    <section className="card cal3-card" aria-label="Trainingskalender">
      {viewMode === '3m' ? (
        <div className="cal3-grid">
          {months.map(m => (
            <div key={m.id} className="cal3-month">
              <div className="cal3-month-lbl">{m.label}</div>
              <div className="cal3-dots" aria-label={`${m.label} ${m.year}`}>
                {m.cells.map((cell, idx) => {
                  if (!cell) return <span key={`e-${idx}`} className="cal3-dot empty" aria-hidden="true" />;
                  const cls = [
                    'cal3-dot',
                    cell.isStrong ? 'active-acc' : cell.isSoft ? 'active-soft' : 'dim',
                    cell.isFuture && !cell.isStrong && !cell.isSoft ? 'future' : '',
                    cell.isToday ? 'is-today' : '',
                  ].filter(Boolean).join(' ');
                  return (
                    <span
                      key={cell.key}
                      className={cls}
                      title={`${cell.key}${cell.isStrong ? ' · Training' : cell.isSoft ? ' · Aktiv' : ''}`}
                      aria-hidden="true"
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="cal-embed">
          <CalendarView
            userId={userId}
            plan={plan}
            week={week}
            logs={logs}
            sessions={sessions}
            activities={activities}
            habits={habits}
            today={todayKey}
            onStartWorkout={onStartWorkout}
            onViewPlan={onViewPlan}
          />
        </div>
      )}

      <div className="cal3-foot">
        <div className="cal3-foot-left">
          <div className="cal3-ring" aria-hidden="true">
            <svg viewBox="0 0 56 56" width="46" height="46">
              <circle cx="28" cy="28" r={ringR} className="cal3-ring-track" fill="none" strokeWidth="4.5" />
              <circle
                cx="28"
                cy="28"
                r={ringR}
                className="cal3-ring-fill"
                fill="none"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 28 28)"
              />
            </svg>
            <span className="cal3-ring-num num">{thisMonthCount}</span>
          </div>
          <div className="cal3-summary">
            <div className="cal3-title">Trainingskalender</div>
            <div className="card-meta num">
              {total3m} aktive Tage · {thisMonthCount} im Monat
            </div>
          </div>
        </div>

        <button
          type="button"
          className="cal3-toggle-btn"
          onClick={() => setViewMode(v => (v === '3m' ? 'month' : '3m'))}
          aria-pressed={viewMode === '3m'}
        >
          <IconCalendar width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
          <span>{viewMode === 'month' ? '3 Monate' : 'Mein Kalender'}</span>
        </button>
      </div>
    </section>
  );
}
