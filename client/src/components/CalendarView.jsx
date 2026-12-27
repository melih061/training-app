import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import {
  HABIT_LABELS,
  fmtLong,
  fmtNum,
  isoOf,
  todayISO,
  workingSetsOf,
} from '../util.js';
import {
  IconBolt,
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDumbbell,
  IconRun,
} from './Icons.jsx';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const DOWS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function monthKey(d) {
  return d.toLocaleDateString('sv-SE').slice(0, 7);
}

function toDateKey(raw) {
  if (!raw) return null;
  const s = String(raw);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
}

function dowOfKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

function formatAgendaHeading(dateKey, todayKey) {
  if (!dateKey) return '';
  const [, m, d] = dateKey.split('-').map(Number);
  if (dateKey === todayKey) {
    return `Heute, ${d}. ${MONTHS_SHORT[m - 1]}.`;
  }
  return fmtLong(dateKey);
}

function formatDistKm(act) {
  const km = Number(act?.distanceKm);
  if (Number.isFinite(km) && km > 0) return km;
  const m = Number(act?.distanceM ?? act?.distance_m);
  if (Number.isFinite(m) && m > 0) return m / 1000;
  return 0;
}

function formatActMins(act) {
  const direct = Number(act?.minutes);
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct);
  const secs = Number(act?.durationS ?? act?.durationSec ?? act?.duration_s);
  if (Number.isFinite(secs) && secs > 0) return Math.max(1, Math.round(secs / 60));
  return 0;
}

export default function CalendarView({
  userId,
  plan = [],
  week = null,
  logs = null,
  sessions = null,
  activities = null,
  habits = null,
  today = null,
  onStartWorkout = null,
  onViewPlan = null,
}) {
  const todayKey = toDateKey(today) || todayISO();
  const [cursor, setCursor] = useState(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  });
  const [filter, setFilter] = useState('all'); // 'all' | 'kraft' | 'lauf'
  const [selected, setSelected] = useState(todayKey);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const month = monthKey(cursor);
  const [year, mo] = month.split('-').map(Number);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.calendar(userId, month)
      .then(res => { if (!cancelled) setData(res); })
      .catch(e => {
        if (!cancelled) {
          setData(null);
          setError(e.message || 'Kalender konnte nicht geladen werden');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [userId, month]);

  // Build local enrichment index from optional passed props
  const localByDate = useMemo(() => {
    const map = {};
    const ensure = key => {
      if (!map[key]) {
        map[key] = {
          dayIds: [],
          sets: 0,
          volume: 0,
          strengthMinutes: 0,
          hasStrength: false,
          hasCardio: false,
          runs: [],
          cardioMinutes: 0,
          habits: {},
        };
      }
      return map[key];
    };

    if (logs && typeof logs === 'object') {
      for (const [dayId, dayObj] of Object.entries(logs)) {
        if (!dayObj || typeof dayObj !== 'object') continue;
        for (const exObj of Object.values(dayObj)) {
          if (!exObj || !Array.isArray(exObj.history)) continue;
          for (const sess of exObj.history) {
            const key = toDateKey(sess?.date);
            if (!key) continue;
            const w = workingSetsOf(sess?.sets);
            if (!w.length) continue;
            const entry = ensure(key);
            entry.hasStrength = true;
            if (!entry.dayIds.includes(dayId)) entry.dayIds.push(dayId);
            for (const s of w) {
              entry.sets += 1;
              entry.volume += (Number(s.kg) || 0) * (Number(s.reps) || 0);
            }
          }
        }
      }
    }

    if (Array.isArray(sessions)) {
      for (const s of sessions) {
        const key = toDateKey(s?.date);
        if (!key) continue;
        const entry = ensure(key);
        const dayId = s?.day_id ?? s?.dayId;
        const mins = Number(s?.minutes) || 0;
        if (dayId === 'cardio') {
          entry.hasCardio = true;
          entry.cardioMinutes += mins;
        } else {
          entry.hasStrength = true;
          entry.strengthMinutes += mins;
          if (dayId && !entry.dayIds.includes(dayId)) entry.dayIds.push(dayId);
        }
      }
    }

    if (Array.isArray(activities)) {
      for (const a of activities) {
        const key = toDateKey(a?.date || a?.started_at || a?.startedAt);
        if (!key) continue;
        const entry = ensure(key);
        entry.hasCardio = true;
        entry.runs.push(a);
      }
    }

    if (habits && typeof habits === 'object') {
      for (const [rawDate, h] of Object.entries(habits)) {
        const key = toDateKey(rawDate);
        if (!key || !h || typeof h !== 'object') continue;
        const entry = ensure(key);
        entry.habits = { ...entry.habits, ...h };
      }
    }

    return map;
  }, [logs, sessions, activities, habits]);

  // Build full 7-column tile grid including dimmed previous/next month overflow days
  const tiles = useMemo(() => {
    const firstOfMonth = new Date(year, mo - 1, 1);
    const firstDow = (firstOfMonth.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(year, mo, 0).getDate();
    const totalNeeded = firstDow + daysInMonth;
    const trailing = (7 - (totalNeeded % 7)) % 7;
    const totalCells = totalNeeded + trailing;
    const startDate = new Date(year, mo - 1, 1 - firstDow);

    const out = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const key = isoOf(d);
      const outside = d.getMonth() !== mo - 1 || d.getFullYear() !== year;
      out.push({
        key,
        dayNum: d.getDate(),
        outside,
        isToday: key === todayKey,
        targetYear: d.getFullYear(),
        targetMonth: d.getMonth(),
      });
    }
    return out;
  }, [year, mo, todayKey]);

  function stepMonth(delta) {
    const next = new Date(year, mo - 1 + delta, 1);
    const nextKey = monthKey(next);
    setCursor(next);
    if (todayKey.startsWith(nextKey)) {
      setSelected(todayKey);
    } else {
      setSelected(`${nextKey}-01`);
    }
  }

  function handleSelectTile(tile) {
    setSelected(tile.key);
    if (tile.outside) {
      setCursor(new Date(tile.targetYear, tile.targetMonth, 1));
    }
  }

  function getDayInfo(key) {
    const srv = data?.days?.[key] || null;
    const loc = localByDate[key] || null;
    const sets = loc?.sets > 0 ? loc.sets : (srv?.sets || 0);
    const volume = loc?.sets > 0 ? Math.round(loc.volume) : Math.round(srv?.volume || 0);
    const mergedDayIds = [...new Set([...(srv?.dayIds || []), ...(loc?.dayIds || [])])];
    const habitsMerged = { ...(srv?.habits || {}), ...(loc?.habits || {}) };
    const hasHabit = Object.values(habitsMerged).some(Boolean);
    const hasStrength = Boolean(
      loc?.hasStrength || sets > 0 || (srv?.dayIds || []).some(id => id && id !== 'cardio')
    );
    const hasRun = Boolean(loc?.hasCardio || (loc?.runs?.length || 0) > 0);
    return {
      srv,
      loc,
      sets,
      volume,
      minutes: loc?.strengthMinutes || srv?.minutes || 0,
      dayIds: mergedDayIds,
      habits: habitsMerged,
      hasHabit,
      hasStrength,
      hasRun,
      weight: srv?.weight ?? null,
    };
  }

  // Build Daily Agenda items for selected date
  const selectedInfo = getDayInfo(selected);
  const selectedDow = selected ? dowOfKey(selected) : null;
  const weekEntry = Array.isArray(week) && selectedDow !== null
    ? week.find(w => w.dow === selectedDow) || null
    : null;
  const planDay = weekEntry && Array.isArray(plan)
    ? plan.find(p => p.id === weekEntry.id) || null
    : null;

  const agendaItems = [];
  let planRepresentedStrength = false;

  // 1. Scheduled plan workout for that weekday
  if (planDay) {
    const isPlanDone = Boolean(
      selectedInfo.dayIds.includes(planDay.id)
      && (selectedInfo.sets > 0 || selectedInfo.hasStrength)
    );
    if (isPlanDone) planRepresentedStrength = true;
    const clickAction = onStartWorkout
      ? () => onStartWorkout(planDay.id)
      : onViewPlan
        ? () => onViewPlan(planDay.id)
        : null;
    agendaItems.push({
      key: `plan-${planDay.id}`,
      tag: 'Plan',
      icon: 'dumbbell',
      title: planDay.name,
      sub: `${planDay.exercises.length} Übungen · ${planDay.sets} Sätze · ~${planDay.mins} Min`,
      done: isPlanDone,
      onClick: clickAction,
    });
  }

  // 2. Logged strength summary (when not already represented by a completed plan row)
  if (!planRepresentedStrength && (selectedInfo.sets > 0 || (selectedInfo.hasStrength && !planDay))) {
    const setsTxt = selectedInfo.sets > 0
      ? `${selectedInfo.sets} Sätze Krafttraining`
      : 'Krafttraining absolviert';
    const subParts = [];
    if (selectedInfo.volume > 0) subParts.push(`${fmtNum(selectedInfo.volume)} kg Volumen`);
    if (selectedInfo.minutes > 0) subParts.push(`${selectedInfo.minutes} Min`);
    if (!subParts.length && selectedInfo.dayIds.length > 0) {
      const names = selectedInfo.dayIds
        .map(id => plan.find(p => p.id === id)?.name || id)
        .join(', ');
      subParts.push(names);
    }
    agendaItems.push({
      key: `strength-${selected}`,
      tag: 'Kraft',
      icon: 'dumbbell',
      title: setsTxt,
      sub: subParts.join(' · ') || 'Einheit abgeschlossen',
      done: true,
    });
  }

  // 3. Logged runs / GPS activities (plus standalone manual cardio session)
  const loggedRuns = selectedInfo.loc?.runs || [];
  if (loggedRuns.length > 0) {
    loggedRuns.forEach((act, idx) => {
      const dist = formatDistKm(act);
      const mins = formatActMins(act);
      const parts = [];
      if (dist > 0) parts.push(`${dist.toFixed(dist >= 10 ? 1 : 2).replace('.', ',')} km`);
      if (mins > 0) parts.push(`${mins} Min`);
      agendaItems.push({
        key: `run-${act.id ?? idx}`,
        tag: 'Lauf',
        icon: 'run',
        title: act.title || 'Lauf',
        sub: parts.join(' · ') || 'GPS-Einheit gespeichert',
        done: true,
      });
    });
  } else if (selectedInfo.loc?.hasCardio) {
    agendaItems.push({
      key: `cardio-log-${selected}`,
      tag: 'Lauf',
      icon: 'run',
      title: 'Ausdauer / Lauf',
      sub: selectedInfo.loc.cardioMinutes > 0
        ? `${selectedInfo.loc.cardioMinutes} Min erfasst`
        : 'Einheit abgeschlossen',
      done: true,
    });
  }

  // 4. Scheduled cardio day when no run logged yet
  if (weekEntry?.id === 'cardio' && !selectedInfo.hasRun) {
    agendaItems.push({
      key: `cardio-plan-${selected}`,
      tag: 'Lauf',
      icon: 'run',
      title: 'Ausdauer / Lauf',
      sub: 'Zone 2 oder GPS',
      done: false,
    });
  }

  // 5. Scheduled rest day when nothing else logged
  if (weekEntry?.id === 'rest' && !selectedInfo.hasStrength && !selectedInfo.hasRun) {
    agendaItems.push({
      key: `rest-${selected}`,
      tag: 'Ruhe',
      icon: 'bolt',
      title: 'Ruhetag & Erholung',
      sub: 'Mobilität, Spaziergang oder Schlaf',
      done: Boolean(selectedInfo.habits?.recovery),
    });
  }

  // 6. Checked habits summary
  const checkedHabits = Object.entries(selectedInfo.habits || {})
    .filter(([, v]) => Boolean(v))
    .map(([k]) => HABIT_LABELS[k] || k);
  if (checkedHabits.length > 0) {
    agendaItems.push({
      key: `habits-${selected}`,
      tag: 'Basics',
      icon: 'check',
      title: 'Tages-Basics',
      sub: checkedHabits.join(', '),
      done: true,
    });
  }

  const renderAgendaIcon = name => {
    const props = { width: 15, height: 15, strokeWidth: 2, 'aria-hidden': 'true' };
    if (name === 'run') return <IconRun {...props} />;
    if (name === 'bolt') return <IconBolt {...props} />;
    if (name === 'check') return <IconCheck {...props} />;
    return <IconDumbbell {...props} />;
  };

  return (
    <div
      className="card cal-modern"
      style={{ opacity: loading ? 0.78 : 1, transition: 'opacity 150ms' }}
    >
      <div className="cal-head-bar">
        <div className="cal-head-top">
          <h3 className="cal-heading">Mein Kalender</h3>
          <span className="cal-year num">{year}</span>
        </div>

        <div className="cal-filter-bar">
          <div className="cal-month-pill" role="group" aria-label="Monat wählen">
            <button
              type="button"
              className="cal-month-step"
              onClick={() => stepMonth(-1)}
              aria-label="Vorheriger Monat"
            >
              <IconChevronLeft width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <span className="cal-month-lbl">
              <IconCalendar width={13} height={13} strokeWidth={2} aria-hidden="true" />
              <span>{MONTHS_SHORT[mo - 1]}</span>
            </span>
            <button
              type="button"
              className="cal-month-step"
              onClick={() => stepMonth(1)}
              aria-label="Nächster Monat"
            >
              <IconChevronRight width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>

          <div className="cal-filter-pills" role="tablist" aria-label="Aktivität filtern">
            {[
              { id: 'all', label: 'Alle' },
              { id: 'kraft', label: 'Kraft' },
              { id: 'lauf', label: 'Lauf' },
            ].map(opt => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`cal-filter-pill${active ? ' active' : ''}`}
                  onClick={() => setFilter(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="auth-error" role="alert" style={{ marginBottom: 8 }}>
          {error}
        </div>
      )}

      <div className="cal-dows" aria-hidden="true">
        {DOWS.map(d => <div key={d} className="cal-dow">{d}</div>)}
      </div>

      <div className="cal-tile-grid" role="grid" aria-label={`${MONTHS_SHORT[mo - 1]} ${year}`}>
        {tiles.map(tile => {
          const info = getDayInfo(tile.key);
          const showStrDot = info.hasStrength && (filter === 'all' || filter === 'kraft');
          const showRunDot = info.hasRun && (filter === 'all' || filter === 'lauf');
          const showHabDot = info.hasHabit && filter === 'all';
          const isSelected = tile.key === selected;
          const cls = [
            'cal-tile',
            tile.outside ? 'outside' : '',
            tile.isToday ? 'is-today' : '',
            isSelected ? 'selected' : '',
            showStrDot || showRunDot || showHabDot ? 'has-dots' : '',
          ].filter(Boolean).join(' ');

          return (
            <button
              key={tile.key}
              type="button"
              className={cls}
              onClick={() => handleSelectTile(tile)}
              aria-label={`${fmtLong(tile.key)}${info.sets ? `, ${info.sets} Sätze` : ''}${info.hasRun ? ', Lauf' : ''}`}
              aria-pressed={isSelected}
              aria-current={tile.isToday ? 'date' : undefined}
            >
              <span className="cal-tile-num num">{tile.dayNum}</span>
              <span className="cal-tile-dots" aria-hidden="true">
                {showStrDot && <span className="cal-dot-str" />}
                {showRunDot && <span className="cal-dot-run" />}
                {showHabDot && <span className="cal-dot-hab" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="cal-agenda-card" aria-label="Tagesplan">
        <div className="cal-agenda-head">
          <div className="cal-agenda-date">{formatAgendaHeading(selected, todayKey)}</div>
          {selectedInfo.weight !== null && (
            <span className="cal-agenda-weight num">{selectedInfo.weight} kg</span>
          )}
        </div>

        {agendaItems.length > 0 ? (
          <div className="cal-agenda-list">
            {agendaItems.map(item => {
              const inner = (
                <>
                  <span className="cal-agenda-tag">{item.tag}</span>
                  <span className="cal-agenda-ico">{renderAgendaIcon(item.icon)}</span>
                  <span className="cal-agenda-body">
                    <span className="cal-agenda-title">{item.title}</span>
                    <span className="cal-agenda-sub">{item.sub}</span>
                  </span>
                  <span
                    className={`cal-agenda-check${item.done ? ' done' : ''}`}
                    aria-label={item.done ? 'Erledigt' : 'Offen'}
                  >
                    {item.done && <IconCheck width={12} height={12} strokeWidth={2.6} aria-hidden="true" />}
                  </span>
                </>
              );

              if (item.onClick) {
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`cal-agenda-row clickable${item.done ? ' is-done' : ''}`}
                    onClick={item.onClick}
                  >
                    {inner}
                  </button>
                );
              }
              return (
                <div
                  key={item.key}
                  className={`cal-agenda-row${item.done ? ' is-done' : ''}`}
                >
                  {inner}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="cal-agenda-empty">Keine Einträge für diesen Tag.</div>
        )}
      </div>
    </div>
  );
}
