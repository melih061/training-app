/* Report builders shared by the server and the browser-only build.
 *
 * Pure functions over plain row arrays so server and localApi produce identical
 * metrics, streaks, workouts, weekly stats, and calendar summaries.
 */

import {
  acuteChronicRatio, addDays, dayNumber, groupExerciseSessions, personalRecords, repRangeSplit,
  round0, round1, strengthIndex, summariseExercise, weekStart,
} from './analytics.js';
import { MAJOR_MUSCLES, muscleOf, MUSCLE_GROUPS, secondaryMusclesOf, targetForMuscle } from './muscles.js';

export const todayISO = () => new Date().toLocaleDateString('sv-SE');

const byDateAsc = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const byDateDesc = (a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0);
const isWorking = r => (r.set_type ?? r.setType) !== 'warmup';
const canonName = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

/* ── logs grouped into the client shape ────────────────────────────────── */
export function groupLogs(setLogs, notes = []) {
  const out = {};
  const sorted = [...setLogs].sort(
    (a, b) => byDateDesc(a, b) || (a.ts ?? 0) - (b.ts ?? 0) || (a.id ?? 0) - (b.id ?? 0)
  );
  for (const r of sorted) {
    const day = (out[r.day_id] ??= {});
    const ex = (day[r.exercise_id] ??= { note: '', history: [] });
    let sess = ex.history.find(h => h.date === r.date);
    if (!sess) { sess = { date: r.date, ts: r.ts ?? 0, sets: [] }; ex.history.push(sess); }
    sess.sets.push({
      id: r.id ?? null,
      kg: r.kg,
      reps: r.reps,
      setType: r.set_type ?? r.setType ?? 'working',
      rir: r.rir ?? null,
    });
    sess.ts = Math.max(sess.ts, r.ts ?? 0);
  }
  for (const n of notes) {
    const day = (out[n.day_id] ??= {});
    (day[n.exercise_id] ??= { note: '', history: [] }).note = n.note;
  }
  return out;
}

/* Plan-aware streak:
 * - Planned rest and cardio days never break a streak!
 * - `count`: consecutive training days bridged across planned rest/cardio days.
 * - `weeks`: consecutive weeks meeting the planned workout count (or ≥ 1 session).
 */
export function computeStreak(setLogs, today = todayISO(), week = []) {
  const working = setLogs.filter(isWorking);
  const dates = [...new Set(working.map(r => r.date))].filter(d => d <= today).sort().reverse();
  const total = dates.length;
  if (!total) return { count: 0, weeks: 0, last: null, total: 0 };

  const trainedSet = new Set(dates);
  const restDows = new Set(
    (week || []).filter(w => w.id === 'rest' || w.id === 'cardio').map(w => w.dow)
  );
  const plannedPerWeek = Math.max(1, (week || []).filter(w => w.id !== 'rest' && w.id !== 'cardio').length || 3);

  const dowOf = iso => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  };

  // Walk backwards from today: rest/cardio days bridge, today itself is grace-period if not yet trained
  let count = 0;
  let cursor = today;
  let missedPlanned = 0;
  for (let step = 0; step < 365; step++) {
    if (trainedSet.has(cursor)) {
      count++;
      missedPlanned = 0;
    } else if (cursor === today) {
      // Day not over yet — grace period
    } else if (restDows.has(dowOf(cursor))) {
      // Scheduled rest / cardio day preserves the streak
    } else {
      missedPlanned++;
      if (missedPlanned >= 1) break;
    }
    cursor = addDays(cursor, -1);
  }

  // Weekly consistency streak: consecutive completed weeks hitting ≥ plannedPerWeek (or ≥ 75% rounded down)
  const minTarget = Math.max(1, Math.min(plannedPerWeek, Math.ceil(plannedPerWeek * 0.75)));
  const daysByWeek = new Map();
  for (const d of dates) {
    const ws = weekStart(d);
    daysByWeek.set(ws, (daysByWeek.get(ws) || 0) + 1);
  }
  const curWs = weekStart(today);
  let weeks = 0;
  // Count current week if already met; always check previous full weeks
  if ((daysByWeek.get(curWs) || 0) >= minTarget) weeks++;
  let wCursor = addDays(curWs, -7);
  for (let i = 0; i < 104; i++) {
    if ((daysByWeek.get(wCursor) || 0) >= minTarget) {
      weeks++;
      wCursor = addDays(wCursor, -7);
    } else {
      break;
    }
  }

  return { count, weeks, last: dates[0], total };
}

export function computePRs(plan, setLogs) {
  const best = new Map();
  for (const r of setLogs) {
    if (!isWorking(r) || !(r.kg > 0)) continue;
    const key = `${r.day_id}\0${r.exercise_id}`;
    const cur = best.get(key);
    if (!cur || r.kg > cur.kg || (r.kg === cur.kg && (r.ts ?? 0) < (cur.ts ?? 0))) {
      best.set(key, { dayId: r.day_id, exId: r.exercise_id, kg: r.kg, reps: r.reps, date: r.date, ts: r.ts });
    }
  }
  const prs = [];
  for (const hit of best.values()) {
    const day = plan.find(d => d.id === hit.dayId);
    const ex = day?.exercises.find(e => e.id === hit.exId);
    if (!ex) continue;
    prs.push({ name: ex.name, kg: hit.kg, reps: hit.reps, date: hit.date, color: day.color });
  }
  return prs.sort((a, b) => b.kg - a.kg);
}

export function habitsMap(habits, sinceISO = '0000-00-00', untilISO = '9999-12-31') {
  const out = {};
  for (const h of habits) {
    if (h.date < sinceISO || h.date > untilISO) continue;
    (out[h.date] ??= {})[h.key] = !!h.value;
  }
  return out;
}

/* 7-day rolling bodyweight average (reduces daily water/sodium noise) */
export function computeWeightTrend(weights) {
  const sorted = [...weights].sort(byDateAsc);
  if (!sorted.length) return { current: null, avg7d: null, prevAvg7d: null, trendDelta: null, points: [] };
  const points = sorted.map((w, i) => {
    const cutoff = addDays(w.date, -6);
    const win = [];
    for (let j = i; j >= 0 && sorted[j].date >= cutoff; j--) win.push(sorted[j].kg);
    const avg = round1(win.reduce((a, x) => a + x, 0) / win.length);
    return { date: w.date, kg: w.kg, avg7d: avg };
  });
  const last = points[points.length - 1];
  const prevCutoff = addDays(last.date, -7);
  const prev = [...points].reverse().find(p => p.date <= prevCutoff) ?? (points.length > 1 ? points[0] : null);
  return {
    current: last.kg,
    avg7d: last.avg7d,
    prevAvg7d: prev ? prev.avg7d : null,
    trendDelta: prev ? round1(last.avg7d - prev.avg7d) : null,
    points,
  };
}

/* ── the Fortschritt tab ─────────────────────────────────────────────── */

export function buildAnalytics({
  setLogs, plan, weights = [], measurements = [], startWeight = null, goalWeight = null,
  macros = null, week = [], weeks = 12, today = todayISO(), deloadWeeks = [],
}) {
  const windowStart = weekStart(addDays(today, -(weeks - 1) * 7));
  const sortedWeights = [...weights].sort(byDateAsc);
  const weightTrend = computeWeightTrend(sortedWeights);
  const bodyweight = weightTrend.current ?? startWeight;

  const planIndex = new Map();
  for (const day of plan) {
    for (const ex of day.exercises) planIndex.set(`${day.id}\0${ex.id}`, { day, ex });
  }

  /* Canonical exercise grouping: exercises sharing the same name across different
     days (or moved between days) merge into ONE seamless strength timeline. */
  const byExercise = new Map();
  for (const row of setLogs) {
    if (row.date > today) continue;
    const rawKey = `${row.day_id}\0${row.exercise_id}`;
    const meta = planIndex.get(rawKey);
    const groupKey = meta ? `name:${canonName(meta.ex.name)}` : `raw:${rawKey}`;
    if (!byExercise.has(groupKey)) {
      byExercise.set(groupKey, {
        dayId: row.day_id,
        exerciseId: row.exercise_id,
        meta,
        rows: [],
      });
    }
    const bucket = byExercise.get(groupKey);
    if (!bucket.meta && meta) { bucket.meta = meta; bucket.dayId = row.day_id; bucket.exerciseId = row.exercise_id; }
    bucket.rows.push(row);
  }

  const exercises = [];
  const allPRs = [];
  for (const entry of byExercise.values()) {
    const meta = entry.meta;
    const mode = meta?.ex.mode ?? 'external';
    const ident = {
      dayId: entry.dayId,
      exerciseId: entry.exerciseId,
      name: meta?.ex.name ?? entry.exerciseId,
      color: meta?.day.color ?? '#8A93A2',
      dayName: meta?.day.name ?? entry.dayId,
      muscle: meta ? muscleOf(meta.ex) : 'Sonstige',
      mode,
      inPlan: !!meta,
    };
    const sessions = groupExerciseSessions(entry.rows, { mode, bodyweight: bodyweight || 0 });
    if (!sessions.length) continue;
    exercises.push({
      ...ident,
      ...summariseExercise(sessions, { mode, deloadWeeks }),
      sessions: sessions.map(s => ({
        date: s.date, sets: s.setCount, reps: s.reps, volume: s.volume,
        topWeight: s.topWeight, e1rm: s.e1rm, maxReps: s.maxReps, bestSet: s.bestSet,
      })),
    });
    allPRs.push(...personalRecords(ident, sessions, mode));
  }
  exercises.sort((a, b) => (b.measuredCount - a.measuredCount) || a.name.localeCompare(b.name));
  allPRs.sort((a, b) => byDateDesc(a, b));

  const workingLogs = setLogs.filter(r => isWorking(r) && r.date <= today);
  const dailyVolume = {};
  const trainingDaySet = new Set();
  let tonnage = 0, totalReps = 0;
  for (const row of workingLogs) {
    const meta = planIndex.get(`${row.day_id}\0${row.exercise_id}`);
    const mode = meta?.ex.mode ?? 'external';
    const effKg = mode === 'bodyweight_plus' && bodyweight > 0 ? bodyweight + (Number(row.kg) || 0) : (Number(row.kg) || 0);
    const v = effKg * (Number(row.reps) || 0);
    tonnage += v;
    totalReps += Number(row.reps) || 0;
    dailyVolume[row.date] = (dailyVolume[row.date] || 0) + v;
    trainingDaySet.add(row.date);
  }
  const trainingDays = [...trainingDaySet].sort();
  const windowRows = workingLogs.filter(r => r.date >= windowStart && r.date <= today).map(r => {
    const meta = planIndex.get(`${r.day_id}\0${r.exercise_id}`);
    return { ...r, mode: meta?.ex.mode ?? 'external' };
  });

  // Muscle volume: primary 1.0x + secondary synergists 0.5x
  const muscleTotals = new Map();
  for (const g of MUSCLE_GROUPS) muscleTotals.set(g, { muscle: g, sets: 0, directSets: 0, volume: 0, exercises: new Set() });
  for (const row of windowRows) {
    const meta = planIndex.get(`${row.day_id}\0${row.exercise_id}`);
    const primary = meta ? muscleOf(meta.ex) : 'Sonstige';
    const t = muscleTotals.get(primary) ?? muscleTotals.get('Sonstige');
    t.sets += 1;
    t.directSets += 1;
    t.volume += (Number(row.kg) || 0) * (Number(row.reps) || 0);
    t.exercises.add(row.exercise_id);

    if (meta) {
      for (const sec of secondaryMusclesOf(meta.ex)) {
        const st = muscleTotals.get(sec);
        if (st) {
          st.sets += 0.5;
          st.exercises.add(row.exercise_id);
        }
      }
    }
  }

  // Prorate current incomplete week slightly so Monday doesn't drag 4-week averages down unfairly
  const activeWeekSet = new Set(trainingDays.filter(d => d >= windowStart).map(weekStart));
  const curWs = weekStart(today);
  let activeWeeks = activeWeekSet.size;
  if (activeWeeks > 1 && activeWeekSet.has(curWs)) {
    const elapsedDays = Math.min(7, dayNumber(today) - dayNumber(curWs) + 1);
    activeWeeks = (activeWeeks - 1) + elapsedDays / 7;
  }
  if (!(activeWeeks > 0)) activeWeeks = 1;

  const hasAnyTraining = windowRows.length > 0;
  const muscles = [...muscleTotals.values()]
    .filter(m => m.sets > 0 || (hasAnyTraining && MAJOR_MUSCLES.includes(m.muscle)))
    .map(m => {
      const weeklySets = round1(m.sets / activeWeeks);
      const target = targetForMuscle(m.muscle);
      const status = m.sets === 0 ? 'fehlt'
        : weeklySets < target.min ? 'wenig'
          : weeklySets > target.max ? 'viel' : 'optimal';
      return {
        muscle: m.muscle,
        sets: round1(m.sets),
        directSets: m.directSets,
        volume: round0(m.volume),
        exercises: m.exercises.size,
        weeklySets,
        target,
        status,
      };
    })
    .sort((a, b) => b.weeklySets - a.weeklySets);

  const weekBuckets = new Map();
  for (let i = 0; i < weeks; i++) {
    const ws = addDays(windowStart, i * 7);
    weekBuckets.set(ws, { weekStart: ws, trainingDays: 0, sets: 0, volume: 0, isDeload: deloadWeeks.includes(ws) });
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

  // Relative strength: strictly e1RM-measured loaded lifts, sorted by ratio before slicing top 6
  const relative = bodyweight > 0
    ? exercises
      .filter(e => e.metricKind === 'e1rm' && e.last?.value > 0)
      .map(e => ({
        dayId: e.dayId,
        exerciseId: e.exerciseId,
        name: e.name,
        color: e.color,
        e1rm: e.last.value,
        ratio: Math.round((e.last.value / bodyweight) * 100) / 100,
      }))
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, 6)
    : [];

  const measured = exercises.filter(e => e.measuredCount >= 2);
  const realPRs = allPRs.filter(p => !p.isFirst);

  /* Weekly Coaching Review (last 7 days vs prior 7 days) */
  const weekCutoff = addDays(today, -6);
  const prevCutoff = addDays(today, -13);
  const this7Logs = workingLogs.filter(r => r.date >= weekCutoff && r.date <= today);
  const prev7Logs = workingLogs.filter(r => r.date >= prevCutoff && r.date < weekCutoff);
  const this7Vol = this7Logs.reduce((a, r) => a + (Number(r.kg) || 0) * (Number(r.reps) || 0), 0);
  const prev7Vol = prev7Logs.reduce((a, r) => a + (Number(r.kg) || 0) * (Number(r.reps) || 0), 0);
  const this7Days = new Set(this7Logs.map(r => r.date)).size;
  const plannedPerWeek = Math.max(1, (week || []).filter(w => w.id !== 'rest' && w.id !== 'cardio').length || 4);
  const prsLast7 = realPRs.filter(p => p.date >= weekCutoff).length;
  const sortedDeloads = [...deloadWeeks].sort();
  const lastDeload = sortedDeloads.length ? sortedDeloads[sortedDeloads.length - 1] : null;
  const weeksSinceDeload = lastDeload
    ? Math.max(0, Math.floor((dayNumber(today) - dayNumber(lastDeload)) / 7))
    : (trainingDays.length ? Math.floor((dayNumber(today) - dayNumber(trainingDays[0])) / 7) : 0);

  let coachNote = 'Starke Basis — bleib einfach dran.';
  if (this7Days === 0) coachNote = 'Noch keine Einheit in den letzten 7 Tagen — starte locker mit dem nächsten geplanten Tag.';
  else if (weeksSinceDeload >= 6 && this7Days >= plannedPerWeek) coachNote = `Du trainierst seit ${weeksSinceDeload} Wochen durch — eine kurze Deload-Woche (~50 % Volumen) bald einplanen.`;
  else if (prsLast7 > 0) coachNote = `${prsLast7} neuer ${prsLast7 === 1 ? 'Bestwert' : 'Bestwerte'} in den letzten 7 Tagen — Progression greift!`;
  else if (this7Days >= plannedPerWeek) coachNote = 'Wochenziel voll erfüllt — Fokus auf Schlaf & Protein für maximale Regeneration.';

  const weeklyReview = {
    days: this7Days,
    planned: plannedPerWeek,
    sets: this7Logs.length,
    volume: round0(this7Vol),
    volumeDeltaPct: prev7Vol > 0 ? Math.round(((this7Vol - prev7Vol) / prev7Vol) * 100) : null,
    prs: prsLast7,
    weeksSinceDeload,
    note: coachNote,
  };

  /* Smart Calorie Trend Check (MacroFactor-light, requires >= 18 days weight span & goalWeight) */
  let calorieCheck = null;
  if (sortedWeights.length >= 4 && goalWeight !== null && bodyweight !== null) {
    const firstW = weightTrend.points[0];
    const lastW = weightTrend.points[weightTrend.points.length - 1];
    const spanDays = dayNumber(lastW.date) - dayNumber(firstW.date);
    if (spanDays >= 18) {
      const ratePerWeek = round1(((lastW.avg7d - firstW.avg7d) / spanDays) * 7);
      const wantsLoss = goalWeight < bodyweight - 0.3;
      const wantsGain = goalWeight > bodyweight + 0.3;
      const curKcal = macros?.kcal ?? null;
      let status = 'on_track', deltaKcal = 0, text = 'Dein Gewichtstrend passt gut zu deinem Ziel.';
      if (wantsLoss) {
        if (ratePerWeek > -0.15) {
          status = 'adjust'; deltaKcal = -150;
          text = `Ø ${ratePerWeek > 0 ? '+' : ''}${ratePerWeek} kg/Woche — leicht langsamer als gedacht. Optional ~150 kcal reduzieren oder Alltagsbewegung erhöhen.`;
        } else if (ratePerWeek < -0.9) {
          status = 'fast'; deltaKcal = 150;
          text = `Ø ${ratePerWeek} kg/Woche — sehr schnelles Tempo. +150 kcal können Muskelmasse & Leistung besser schützen.`;
        } else {
          text = `Ø ${ratePerWeek} kg/Woche — nachhaltiges Tempo (0,2–0,8 kg/Woche) Richtung ${goalWeight} kg.`;
        }
      } else if (wantsGain) {
        if (ratePerWeek < 0.1) {
          status = 'adjust'; deltaKcal = 150;
          text = `Ø ${ratePerWeek > 0 ? '+' : ''}${ratePerWeek} kg/Woche — für sauberen Aufbau optional ~150 kcal ergänzen.`;
        } else if (ratePerWeek > 0.5) {
          status = 'fast'; deltaKcal = -150;
          text = `Ø +${ratePerWeek} kg/Woche — etwas zügiger Aufbau; −150 kcal halten den Fettanteil niedriger.`;
        } else {
          text = `Ø +${ratePerWeek} kg/Woche — idealer, kontrollierter Muskelaufbau Richtung ${goalWeight} kg.`;
        }
      }
      calorieCheck = { ratePerWeek, status, deltaKcal, suggestedKcal: curKcal ? Math.max(1200, curKcal + deltaKcal) : null, text };
    }
  }

  /* Waist measurements (cm) for Body Recomp tracking */
  const sortedMeas = [...measurements].filter(m => m.waist_cm > 0).sort(byDateAsc);
  const waist = {
    current: sortedMeas.length ? sortedMeas[sortedMeas.length - 1].waist_cm : null,
    first: sortedMeas.length ? sortedMeas[0].waist_cm : null,
    delta: sortedMeas.length >= 2 ? round1(sortedMeas[sortedMeas.length - 1].waist_cm - sortedMeas[0].waist_cm) : null,
    points: sortedMeas.map(m => ({ date: m.date, cm: m.waist_cm })),
  };

  return {
    generatedAt: new Date().toISOString(),
    range: { from: windowStart, to: today, weeks, activeWeeks: round1(activeWeeks) },
    totals: {
      sets: workingLogs.length,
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
    prCount: realPRs.length,
    muscles,
    repRanges: repRangeSplit(windowRows),
    load: acuteChronicRatio(dailyVolume, today, { firstTrainingDate: trainingDays[0] ?? null, deloadWeeks }),
    consistency,
    bodyweight: { current: bodyweight, trend: weightTrend, relative },
    waist,
    weeklyReview,
    calorieCheck,
  };
}

/* ── weekly stats (shared by server & localApi) ──────────────────────── */

export function buildStats({ setLogs, sessions = [], weeks = 12, today = todayISO() }) {
  const weeksBack = Math.min(52, Math.max(1, Math.round(Number(weeks)) || 12));
  const startISO = addDays(weekStart(today), -(weeksBack - 1) * 7);

  const buckets = [];
  const byWeek = {};
  for (let i = 0; i < weeksBack; i++) {
    const ws = addDays(startISO, i * 7);
    const w = { weekStart: ws, volume: 0, sets: 0, minutes: 0, sessions: 0, days: new Set() };
    byWeek[ws] = w;
    buckets.push(w);
  }
  for (const l of setLogs) {
    if (!isWorking(l) || l.date < startISO || l.date > today) continue;
    const w = byWeek[weekStart(l.date)];
    if (!w) continue;
    w.sets += 1;
    w.volume += (Number(l.kg) || 0) * (Number(l.reps) || 0);
    w.days.add(l.date);
  }
  for (const s of sessions) {
    if (s.date < startISO || s.date > today) continue;
    const w = byWeek[weekStart(s.date)];
    if (!w) continue;
    w.sessions += 1;
    w.minutes += Number(s.minutes) || 0;
  }
  return buckets.map(w => ({
    weekStart: w.weekStart,
    volume: round0(w.volume),
    sets: w.sets,
    minutes: w.minutes,
    sessions: w.sessions,
    trainingDays: w.days.size,
  }));
}

/* ── every workout, newest first ─────────────────────────────────────── */

export function buildWorkouts({ setLogs, plan, sessions = [], limit = 60 }) {
  const planIndex = new Map();
  for (const day of plan) for (const ex of day.exercises) planIndex.set(`${day.id}\0${ex.id}`, { day, ex });

  const minutesByDay = {};
  for (const s of sessions) {
    const k = `${s.date}\0${s.day_id}`;
    minutesByDay[k] = (minutesByDay[k] || 0) + (Number(s.minutes) || 0);
  }

  const rows = [...setLogs].sort(
    (a, b) => byDateDesc(a, b) || (a.ts ?? 0) - (b.ts ?? 0) || (a.id ?? 0) - (b.id ?? 0)
  );
  const byDay = new Map();
  for (const row of rows) {
    const key = `${row.date}\0${row.day_id}`;
    if (!byDay.has(key)) {
      const day = plan.find(d => d.id === row.day_id);
      byDay.set(key, {
        date: row.date, dayId: row.day_id,
        dayName: day?.name ?? row.day_id, color: day?.color ?? '#8A93A2',
        minutes: minutesByDay[key] ?? null,
        sets: 0, reps: 0, volume: 0, exercises: new Map(),
      });
    }
    const d = byDay.get(key);
    const kg = Number(row.kg) || 0, reps = Number(row.reps) || 0;
    const setType = row.set_type ?? row.setType ?? 'working';
    if (setType !== 'warmup') {
      d.sets += 1; d.reps += reps; d.volume += kg * reps;
    }
    if (!d.exercises.has(row.exercise_id)) {
      const meta = planIndex.get(`${row.day_id}\0${row.exercise_id}`);
      d.exercises.set(row.exercise_id, {
        exerciseId: row.exercise_id, name: meta?.ex.name ?? row.exercise_id,
        mode: meta?.ex.mode ?? 'external', sets: [],
      });
    }
    d.exercises.get(row.exercise_id).sets.push({
      id: row.id ?? null, kg, reps, setType, rir: row.rir ?? null,
    });
  }

  const workouts = [...byDay.values()].slice(0, limit).map(d => ({
    date: d.date, dayId: d.dayId, dayName: d.dayName, color: d.color,
    minutes: d.minutes, sets: d.sets, reps: d.reps, volume: round0(d.volume),
    exercises: [...d.exercises.values()].map(e => {
      const s = groupExerciseSessions(
        e.sets.map(x => ({ ...x, date: d.date })),
        { mode: e.mode }
      )[0];
      return {
        exerciseId: e.exerciseId, name: e.name, mode: e.mode, sets: e.sets,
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
    if (!isWorking(r) || r.date < from || r.date > to) continue;
    const d = (days[r.date] ??= blank());
    if (!d.dayIds.includes(r.day_id)) d.dayIds.push(r.day_id);
    d.sets += 1;
    d.volume += (Number(r.kg) || 0) * (Number(r.reps) || 0);
  }
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue;
    (days[s.date] ??= blank()).minutes += Number(s.minutes) || 0;
  }
  for (const [date, h] of Object.entries(habitsMap(habits, from, to))) {
    (days[date] ??= blank()).habits = h;
  }
  for (const w of weights) {
    if (w.date < from || w.date > to) continue;
    (days[w.date] ??= blank()).weight = w.kg;
  }
  for (const d of Object.values(days)) d.volume = round0(d.volume);

  return { month, days };
}
