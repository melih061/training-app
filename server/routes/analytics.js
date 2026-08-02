import { Router } from 'express';
import { db, getUser, getPlan, todayISO } from '../db.js';
import { muscleOf, WEEKLY_SET_TARGET, MUSCLE_GROUPS } from '../muscles.js';
import {
  acuteChronicRatio, addDays, groupExerciseSessions, personalRecords,
  repRangeSplit, round0, round1, strengthIndex, summariseExercise, weekStart,
} from '../analytics.js';

const r = Router();

/* One call returns the whole Fortschritt tab. Everything is recomputed from
   set_logs on read, so changing a formula never leaves stale numbers behind and
   older workouts are analysed retroactively. */
r.get('/:id/analytics', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });

  const requested = Math.round(Number(req.query.weeks));
  const weeks = Number.isFinite(requested) && requested > 0 ? Math.min(52, requested) : 12;
  const today = todayISO();
  const windowStart = weekStart(addDays(today, -(weeks - 1) * 7));

  const rows = db.prepare(
    'SELECT day_id, exercise_id, date, kg, reps FROM set_logs WHERE user_id = ? ORDER BY date ASC, ts ASC'
  ).all(user.id);

  const plan = getPlan(user.id);
  const planIndex = new Map();
  for (const day of plan) {
    for (const ex of day.exercises) {
      planIndex.set(`${day.id}|${ex.id}`, { day, ex });
    }
  }

  /* ── per exercise ── */
  const byExercise = new Map();
  for (const row of rows) {
    const key = `${row.day_id}|${row.exercise_id}`;
    if (!byExercise.has(key)) byExercise.set(key, []);
    byExercise.get(key).push(row);
  }

  const exercises = [];
  const allPRs = [];
  for (const [key, exRows] of byExercise) {
    const meta = planIndex.get(key);
    // an exercise deleted from the plan keeps its history; label it from the id
    const [dayId, exerciseId] = key.split('|');
    const name = meta?.ex.name ?? exerciseId;
    const color = meta?.day.color ?? '#8E8E93';
    const dayName = meta?.day.name ?? dayId;
    const muscle = meta ? muscleOf(meta.ex) : 'Sonstige';

    const sessions = groupExerciseSessions(exRows);
    const summary = summariseExercise(sessions);
    const ident = { dayId, exerciseId, name, color, dayName, muscle, inPlan: !!meta };

    exercises.push({
      ...ident,
      ...summary,
      sessions: sessions.map(s => ({
        date: s.date, sets: s.setCount, reps: s.reps, volume: s.volume,
        topWeight: s.topWeight, e1rm: s.e1rm, maxReps: s.maxReps, bestSet: s.bestSet,
      })),
    });
    allPRs.push(...personalRecords(ident, sessions));
  }

  exercises.sort((a, b) => (b.measuredCount - a.measuredCount) || a.name.localeCompare(b.name));
  allPRs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  /* ── totals (all time) ── */
  const dailyVolume = {};
  const dailySets = {};
  let tonnage = 0, totalReps = 0;
  for (const row of rows) {
    const v = (Number(row.kg) || 0) * (Number(row.reps) || 0);
    tonnage += v;
    totalReps += Number(row.reps) || 0;
    dailyVolume[row.date] = (dailyVolume[row.date] || 0) + v;
    dailySets[row.date] = (dailySets[row.date] || 0) + 1;
  }
  const trainingDays = Object.keys(dailySets).sort();

  /* ── window slices ── */
  const windowRows = rows.filter(row => row.date >= windowStart);

  const muscleTotals = new Map();
  for (const g of MUSCLE_GROUPS) muscleTotals.set(g, { muscle: g, sets: 0, volume: 0, exercises: new Set() });
  for (const row of windowRows) {
    const meta = planIndex.get(`${row.day_id}|${row.exercise_id}`);
    const muscle = meta ? muscleOf(meta.ex) : 'Sonstige';
    const t = muscleTotals.get(muscle) ?? muscleTotals.get('Sonstige');
    t.sets += 1;
    t.volume += (Number(row.kg) || 0) * (Number(row.reps) || 0);
    t.exercises.add(row.exercise_id);
  }
  // only count weeks the user actually trained, so a long break doesn't
  // silently dilute the weekly average into "you are undertraining everything"
  const activeWeeks = new Set(trainingDays.filter(d => d >= windowStart).map(weekStart)).size || 1;
  const muscles = [...muscleTotals.values()]
    .filter(m => m.sets > 0)
    .map(m => {
      const weeklySets = round1(m.sets / activeWeeks);
      return {
        muscle: m.muscle,
        sets: m.sets,
        volume: round0(m.volume),
        exercises: m.exercises.size,
        weeklySets,
        status: weeklySets < WEEKLY_SET_TARGET.min ? 'wenig'
          : weeklySets > WEEKLY_SET_TARGET.max ? 'viel' : 'optimal',
      };
    })
    .sort((a, b) => b.weeklySets - a.weeklySets);

  /* ── weekly consistency ── */
  const weekBuckets = new Map();
  for (let i = 0; i < weeks; i++) {
    const ws = addDays(windowStart, i * 7);
    weekBuckets.set(ws, { weekStart: ws, trainingDays: 0, sets: 0, volume: 0, tonnage: 0 });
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

  /* ── bodyweight & relative strength ── */
  const weights = db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date ASC').all(user.id);
  const bodyweight = weights.length ? weights[weights.length - 1].kg : (user.start_weight ?? null);
  const relative = bodyweight > 0
    ? exercises
      .filter(e => e.kind === 'loaded' && e.last?.value > 0)
      .slice(0, 6)
      .map(e => ({
        name: e.name, color: e.color,
        e1rm: e.last.value,
        ratio: Math.round((e.last.value / bodyweight) * 100) / 100,
      }))
      .sort((a, b) => b.ratio - a.ratio)
    : [];

  const measured = exercises.filter(e => e.measuredCount >= 2);
  res.json({
    generatedAt: new Date().toISOString(),
    range: { from: windowStart, to: today, weeks, activeWeeks },
    totals: {
      sets: rows.length,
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
  });
});

/* Every logged session across all exercises, newest first — the "was habe ich
   an dem Tag gemacht" view. */
r.get('/:id/workouts', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'user nicht gefunden' });
  const limit = Math.min(200, Math.max(1, Math.round(Number(req.query.limit)) || 60));

  const rows = db.prepare(
    'SELECT day_id, exercise_id, date, kg, reps FROM set_logs WHERE user_id = ? ORDER BY date DESC, ts ASC'
  ).all(user.id);

  const plan = getPlan(user.id);
  const planIndex = new Map();
  for (const day of plan) for (const ex of day.exercises) planIndex.set(`${day.id}|${ex.id}`, { day, ex });

  const sessionRows = db.prepare(
    'SELECT date, day_id, minutes FROM workout_sessions WHERE user_id = ?'
  ).all(user.id);
  const minutesByDay = {};
  for (const s of sessionRows) minutesByDay[`${s.date}|${s.day_id}`] = s.minutes;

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
        exerciseId: row.exercise_id,
        name: meta?.ex.name ?? row.exercise_id,
        sets: [],
      });
    }
    d.exercises.get(row.exercise_id).sets.push({ kg, reps });
  }

  const workouts = [...byDay.values()].slice(0, limit).map(d => {
    const exercises = [...d.exercises.values()].map(e => {
      const grouped = groupExerciseSessions(e.sets.map(s => ({ ...s, date: d.date })));
      const s = grouped[0];
      return {
        exerciseId: e.exerciseId, name: e.name,
        sets: e.sets, e1rm: s?.e1rm ?? null,
        topWeight: s?.topWeight ?? 0, volume: s?.volume ?? 0,
      };
    });
    return {
      date: d.date, dayId: d.dayId, dayName: d.dayName, color: d.color,
      minutes: d.minutes, sets: d.sets, reps: d.reps,
      volume: round0(d.volume), exercises,
    };
  });

  res.json({ workouts, total: byDay.size });
});

export default r;
