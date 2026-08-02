/* Report builders shared by the server and the browser-only build.
 *
 * Everything here takes plain arrays of rows and returns plain objects — no
 * database handle, no SQL. The server passes rows it read from SQLite; the
 * static build passes rows it read from localStorage. Both get identical
 * numbers because it is literally the same code.
 *
 * Row shapes (as stored):
 *   setLog   { day_id, exercise_id, date, kg, reps, ts }
 *   note     { day_id, exercise_id, note }
 *   weight   { date, kg }
 *   habit    { date, key, value }
 *   session  { id, date, day_id, sets, planned, completed, volume, minutes, ts }
 */

import {
  acuteChronicRatio, addDays, groupExerciseSessions, personalRecords, repRangeSplit,
  round0, round1, strengthIndex, summariseExercise, weekStart,
} from './analytics.js';
import { muscleOf, MUSCLE_GROUPS, WEEKLY_SET_TARGET } from './muscles.js';

export const todayISO = () => new Date().toLocaleDateString('sv-SE');

const byDateAsc = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const byDateDesc = (a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0);

/* ── logs grouped into the shape the client renders ──────────────────────
   { [dayId]: { [exId]: { note, history: [{date, ts, sets:[{kg,reps}]}] } } } */
export function groupLogs(setLogs, notes = []) {
  const out = {};
  const sorted = [...setLogs].sort((a, b) => byDateDesc(a, b) || (a.ts ?? 0) - (b.ts ?? 0));
  for (const r of sorted) {
    const day = (out[r.day_id] ??= {});
    const ex = (day[r.exercise_id] ??= { note: '', history: [] });
    let sess = ex.history.find(h => h.date === r.date);
    if (!sess) { sess = { date: r.date, ts: r.ts ?? 0, sets: [] }; ex.history.push(sess); }
    sess.sets.push({ kg: r.kg, reps: r.reps });
    sess.ts = Math.max(sess.ts, r.ts ?? 0);
  }
  for (const n of notes) {
    const day = (out[n.day_id] ??= {});
    (day[n.exercise_id] ??= { note: '', history: [] }).note = n.note;
  }
  return out;
}

/* consecutive days ending today or yesterday with at least one logged set */
export function computeStreak(setLogs, today = todayISO()) {
  const dates = [...new Set(setLogs.map(r => r.date))].sort().reverse();
  const total = dates.length;
  if (!total) return { count: 0, last: null, total: 0 };
  const dayMs = 86400000;
  const toDay = iso => Math.floor(new Date(iso + 'T12:00:00').getTime() / dayMs);
  const todayNum = toDay(today);
  if (dates[0] !== today && toDay(dates[0]) !== todayNum - 1) {
    return { count: 0, last: dates[0], total };
  }
  let count = 0;
  let expected = toDay(dates[0]);
  for (const d of dates) {
    if (toDay(d) === expected) { count++; expected--; }
    else break;
  }
  return { count, last: dates[0], total };
}

export function computePRs(plan, setLogs) {
  const best = new Map();
  for (const r of setLogs) {
    if (!(r.kg > 0)) continue;
    const key = `${r.day_id}|${r.exercise_id}`;
    const cur = best.get(key);
    if (!cur || r.kg > cur.kg || (r.kg === cur.kg && (r.ts ?? 0) < (cur.ts ?? 0))) {
      best.set(key, { kg: r.kg, reps: r.reps, date: r.date, ts: r.ts });
    }
  }
  const prs = [];
  for (const [key, hit] of best) {
    const [dayId, exId] = key.split('|');
    const day = plan.find(d => d.id === dayId);
    const ex = day?.exercises.find(e => e.id === exId);
    if (!ex) continue;
    prs.push({ name: ex.name, kg: hit.kg, reps: hit.reps, date: hit.date, color: day.color });
  }
  return prs.sort((a, b) => b.kg - a.kg);
}

export function habitsMap(habits, sinceISO = '0000-00-00') {
  const out = {};
  for (const h of habits) {
    if (h.date < sinceISO) continue;
    (out[h.date] ??= {})[h.key] = !!h.value;
  }
  return out;
}

/* ── the Fortschritt tab ─────────────────────────────────────────────── */

export function buildAnalytics({ setLogs, plan, weights = [], startWeight = null, weeks = 12, today = todayISO() }) {
  const windowStart = weekStart(addDays(today, -(weeks - 1) * 7));

  const planIndex = new Map();
  for (const day of plan) {
    for (const ex of day.exercises) planIndex.set(`${day.id}|${ex.id}`, { day, ex });
  }

  const byExercise = new Map();
  for (const row of setLogs) {
    const key = `${row.day_id}|${row.exercise_id}`;
    if (!byExercise.has(key)) byExercise.set(key, []);
    byExercise.get(key).push(row);
  }

  const exercises = [];
  const allPRs = [];
  for (const [key, exRows] of byExercise) {
    const meta = planIndex.get(key);
    const [dayId, exerciseId] = key.split('|');
    const ident = {
      dayId, exerciseId,
      name: meta?.ex.name ?? exerciseId,
      color: meta?.day.color ?? '#8E8E93',
      dayName: meta?.day.name ?? dayId,
      muscle: meta ? muscleOf(meta.ex) : 'Sonstige',
      inPlan: !!meta,
    };
    const sessions = groupExerciseSessions(exRows);
    exercises.push({
      ...ident,
      ...summariseExercise(sessions),
      sessions: sessions.map(s => ({
        date: s.date, sets: s.setCount, reps: s.reps, volume: s.volume,
        topWeight: s.topWeight, e1rm: s.e1rm, maxReps: s.maxReps, bestSet: s.bestSet,
      })),
    });
    allPRs.push(...personalRecords(ident, sessions));
  }
  exercises.sort((a, b) => (b.measuredCount - a.measuredCount) || a.name.localeCompare(b.name));
  allPRs.sort((a, b) => byDateDesc(a, b));

  const dailyVolume = {};
  const trainingDaySet = new Set();
  let tonnage = 0, totalReps = 0;
  for (const row of setLogs) {
    const v = (Number(row.kg) || 0) * (Number(row.reps) || 0);
    tonnage += v;
    totalReps += Number(row.reps) || 0;
    dailyVolume[row.date] = (dailyVolume[row.date] || 0) + v;
    trainingDaySet.add(row.date);
  }
  const trainingDays = [...trainingDaySet].sort();
  const windowRows = setLogs.filter(r => r.date >= windowStart);

  const muscleTotals = new Map();
  for (const g of MUSCLE_GROUPS) muscleTotals.set(g, { muscle: g, sets: 0, volume: 0, exercises: new Set() });
  for (const row of windowRows) {
    const meta = planIndex.get(`${row.day_id}|${row.exercise_id}`);
    const t = muscleTotals.get(meta ? muscleOf(meta.ex) : 'Sonstige') ?? muscleTotals.get('Sonstige');
    t.sets += 1;
    t.volume += (Number(row.kg) || 0) * (Number(row.reps) || 0);
    t.exercises.add(row.exercise_id);
  }
  // only weeks actually trained, so a long break does not dilute the average
  const activeWeeks = new Set(trainingDays.filter(d => d >= windowStart).map(weekStart)).size || 1;
  const muscles = [...muscleTotals.values()]
    .filter(m => m.sets > 0)
    .map(m => {
      const weeklySets = round1(m.sets / activeWeeks);
      return {
        muscle: m.muscle, sets: m.sets, volume: round0(m.volume), exercises: m.exercises.size, weeklySets,
        status: weeklySets < WEEKLY_SET_TARGET.min ? 'wenig'
          : weeklySets > WEEKLY_SET_TARGET.max ? 'viel' : 'optimal',
      };
    })
    .sort((a, b) => b.weeklySets - a.weeklySets);

  const weekBuckets = new Map();
  for (let i = 0; i < weeks; i++) {
    const ws = addDays(windowStart, i * 7);
    weekBuckets.set(ws, { weekStart: ws, trainingDays: 0, sets: 0, volume: 0 });
  }
  for (const row of windowRows) {
    const b = weekBuckets.get(weekStart(row.date));
    if (!b) continue;
    b.sets += 1;
    b.volume += (Number(row.kg) || 0) * (Number(row.reps) || 0);
  }
  for (const d of trainingDays) {
    const b = weekBuckets.get(weekStart(d));
    if (b) b.trainingDays += 1;
  }
  const consistency = [...weekBuckets.values()].map(b => ({ ...b, volume: round0(b.volume) }));

  const sortedWeights = [...weights].sort(byDateAsc);
  const bodyweight = sortedWeights.length ? sortedWeights[sortedWeights.length - 1].kg : startWeight;
  const relative = bodyweight > 0
    ? exercises
      .filter(e => e.kind === 'loaded' && e.last?.value > 0)
      .slice(0, 6)
      .map(e => ({
        name: e.name, color: e.color, e1rm: e.last.value,
        ratio: Math.round((e.last.value / bodyweight) * 100) / 100,
      }))
      .sort((a, b) => b.ratio - a.ratio)
    : [];

  const measured = exercises.filter(e => e.measuredCount >= 2);
  return {
    generatedAt: new Date().toISOString(),
    range: { from: windowStart, to: today, weeks, activeWeeks },
    totals: {
      sets: setLogs.length,
      reps: totalReps,
      tonnage: round0(tonnage),
      trainingDays: trainingDays.length,
      firstDay: trainingDays[0] ?? null,
      lastDay: trainingDays[trainingDays.length - 1] ?? null,
      trackedExercises: exercises.length,
      windowSets: windowRows.length,
      windowVolume: round0(windowRows.reduce((a, x) => a + (Number(x.kg) || 0) * (Number(x.reps) || 0), 0)),
    },
    index: strengthIndex(exercises),
    exercises,
    highlights: {
      rising: measured.filter(e => e.status === 'steigend').slice(0, 5),
      stalled: measured.filter(e => e.plateau).slice(0, 5),
      falling: measured.filter(e => e.status === 'fallend').slice(0, 5),
    },
    prs: allPRs.slice(0, 40),
    prCount: allPRs.length,
    muscles,
    repRanges: repRangeSplit(windowRows),
    load: acuteChronicRatio(dailyVolume, today),
    consistency,
    bodyweight: { current: bodyweight, relative },
  };
}

/* ── every workout, newest first ─────────────────────────────────────── */

export function buildWorkouts({ setLogs, plan, sessions = [], limit = 60 }) {
  const planIndex = new Map();
  for (const day of plan) for (const ex of day.exercises) planIndex.set(`${day.id}|${ex.id}`, { day, ex });

  const minutesByDay = {};
  for (const s of sessions) minutesByDay[`${s.date}|${s.day_id}`] = s.minutes;

  const rows = [...setLogs].sort((a, b) => byDateDesc(a, b) || (a.ts ?? 0) - (b.ts ?? 0));
  const byDay = new Map();
  for (const row of rows) {
    const key = `${row.date}|${row.day_id}`;
    if (!byDay.has(key)) {
      const day = plan.find(d => d.id === row.day_id);
      byDay.set(key, {
        date: row.date, dayId: row.day_id,
        dayName: day?.name ?? row.day_id, color: day?.color ?? '#8E8E93',
        minutes: minutesByDay[key] ?? null,
        sets: 0, reps: 0, volume: 0, exercises: new Map(),
      });
    }
    const d = byDay.get(key);
    const kg = Number(row.kg) || 0, reps = Number(row.reps) || 0;
    d.sets += 1; d.reps += reps; d.volume += kg * reps;
    if (!d.exercises.has(row.exercise_id)) {
      const meta = planIndex.get(`${row.day_id}|${row.exercise_id}`);
      d.exercises.set(row.exercise_id, {
        exerciseId: row.exercise_id, name: meta?.ex.name ?? row.exercise_id, sets: [],
      });
    }
    d.exercises.get(row.exercise_id).sets.push({ kg, reps });
  }

  const workouts = [...byDay.values()].slice(0, limit).map(d => ({
    date: d.date, dayId: d.dayId, dayName: d.dayName, color: d.color,
    minutes: d.minutes, sets: d.sets, reps: d.reps, volume: round0(d.volume),
    exercises: [...d.exercises.values()].map(e => {
      const s = groupExerciseSessions(e.sets.map(x => ({ ...x, date: d.date })))[0];
      return {
        exerciseId: e.exerciseId, name: e.name, sets: e.sets,
        e1rm: s?.e1rm ?? null, topWeight: s?.topWeight ?? 0, volume: s?.volume ?? 0,
      };
    }),
  }));

  return { workouts, total: byDay.size };
}

/* ── calendar month ──────────────────────────────────────────────────── */

export function buildCalendar({ setLogs, sessions = [], habits = [], weights = [], month }) {
  const from = month + '-01', to = month + '-31';
  const blank = () => ({ dayIds: [], sets: 0, volume: 0, habits: {}, weight: null, minutes: 0 });
  const days = {};

  for (const r of setLogs) {
    if (r.date < from || r.date > to) continue;
    const d = (days[r.date] ??= blank());
    if (!d.dayIds.includes(r.day_id)) d.dayIds.push(r.day_id);
    d.sets += 1;
    d.volume += (Number(r.kg) || 0) * (Number(r.reps) || 0);
  }
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue;
    (days[s.date] ??= blank()).minutes += s.minutes || 0;
  }
  for (const [date, h] of Object.entries(habitsMap(habits, from))) {
    if (date > to) continue;
    (days[date] ??= blank()).habits = h;
  }
  for (const w of weights) {
    if (w.date < from || w.date > to) continue;
    (days[w.date] ??= blank()).weight = w.kg;
  }
  for (const d of Object.values(days)) d.volume = round0(d.volume);

  return { month, days };
}
