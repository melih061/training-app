/* Pure trophy & milestone computation shared by client and server.
 * Zero DB access, zero side effects, zero emojis.
 */

import { weekStart } from './analytics.js';
import { todayISO } from './report.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isIsoDate = v => typeof v === 'string' && ISO_DATE_RE.test(v);

const clampPct = (current, target) => {
  if (!(target > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((Math.max(0, current) / target) * 100)));
};

const fmtInt = n => Math.round(Number(n) || 0).toLocaleString('de-DE');
const fmtKm = n => {
  const val = Math.round((Number(n) || 0) * 10) / 10;
  return val.toLocaleString('de-DE', {
    minimumFractionDigits: Number.isInteger(val) ? 0 : 1,
    maximumFractionDigits: 1,
  });
};

const makeTrophy = ({ id, title, desc, category, icon, current, target, progressLabel, unlocked }) => ({
  id,
  title,
  desc,
  category,
  icon,
  unlocked: Boolean(unlocked),
  current,
  target,
  pct: unlocked ? 100 : clampPct(current, target),
  progressLabel,
});

const distKmOf = act => {
  if (!act || typeof act !== 'object') return 0;
  const km = Number(act.distanceKm);
  if (Number.isFinite(km) && km > 0) return km;
  const m = Number(act.distanceM ?? act.distance_m);
  if (Number.isFinite(m) && m > 0) return m / 1000;
  return 0;
};

const isRunActivity = act => {
  if (!act || typeof act !== 'object') return false;
  const t = String(act.type || 'run').toLowerCase();
  return t === 'run' || t === 'running';
};

const isCardioLikeActivity = act => {
  if (!act || typeof act !== 'object') return false;
  const t = String(act.type || 'run').toLowerCase();
  return t === 'run' || t === 'running' || t === 'cardio';
};

export function computeTrophies({
  logs,
  sessions,
  activities,
  habits,
  streak,
  prs,
  plan,
  week,
  dailyToday,
  user,
} = {}) {
  // 1. Aggregate grouped strength logs safely (excluding warmup sets)
  let logWorkingSets = 0;
  let logVolume = 0;
  const logStrengthDates = new Set();
  const logPrExercises = new Set();

  if (logs && typeof logs === 'object' && !Array.isArray(logs)) {
    for (const [dayId, dayObj] of Object.entries(logs)) {
      if (!dayObj || typeof dayObj !== 'object') continue;
      for (const [exId, exObj] of Object.entries(dayObj)) {
        const history = Array.isArray(exObj?.history) ? exObj.history : [];
        for (const entry of history) {
          const sets = Array.isArray(entry?.sets) ? entry.sets : [];
          let dayHasWorking = false;
          for (const s of sets) {
            if (!s || typeof s !== 'object') continue;
            if ((s.setType ?? s.set_type) === 'warmup') continue;
            const kg = Math.max(0, Number(s.kg) || 0);
            const reps = Math.max(0, Number(s.reps) || 0);
            logWorkingSets += 1;
            logVolume += kg * reps;
            dayHasWorking = true;
            if (kg > 0) logPrExercises.add(`${dayId}\0${exId}`);
          }
          if (dayHasWorking && isIsoDate(entry?.date)) {
            logStrengthDates.add(entry.date);
          }
        }
      }
    }
  }

  // 2. Aggregate completed sessions safely (avoiding double-count with logs)
  const sessionsList = Array.isArray(sessions) ? sessions.filter(Boolean) : [];
  let sessionWorkingSets = 0;
  let sessionVolume = 0;
  let completedSessionCount = 0;
  let cardioSessionCount = 0;
  const sessionStrengthDates = new Set();
  const activeDates = new Set(logStrengthDates);

  for (const s of sessionsList) {
    const dayId = String(s.day_id ?? s.dayId ?? '');
    if (dayId === 'rest') continue;

    const setsCount = Math.max(0, Math.round(Number(s.sets) || 0));
    const vol = Math.max(0, Number(s.volume) || 0);
    const completed = Math.max(0, Number(s.completed) || 0);
    const minutes = Math.max(0, Number(s.minutes) || 0);
    const hasActivity = setsCount > 0 || vol > 0 || completed > 0 || minutes > 0;

    if (!hasActivity) continue;
    completedSessionCount += 1;
    if (isIsoDate(s.date)) activeDates.add(s.date);

    if (dayId === 'cardio') {
      cardioSessionCount += 1;
    } else {
      sessionWorkingSets += setsCount;
      sessionVolume += vol;
      if (isIsoDate(s.date)) sessionStrengthDates.add(s.date);
    }
  }

  const totalWorkingSets = Math.max(logWorkingSets, sessionWorkingSets);
  const totalVolume = Math.round(Math.max(logVolume, sessionVolume));

  const strengthDates = new Set([...logStrengthDates, ...sessionStrengthDates]);
  const workoutCount = Math.max(strengthDates.size, completedSessionCount);

  // 3. Weekly kraft completion & active ISO weeks
  const plannedKraftCount = Array.isArray(week)
    ? week.filter(w => w && typeof w.id === 'string' && w.id !== 'rest' && w.id !== 'cardio').length
    : 0;
  const weekWarriorTarget = Math.max(1, plannedKraftCount);

  const kraftDatesByWeek = new Map();
  for (const d of strengthDates) {
    const ws = weekStart(d);
    let set = kraftDatesByWeek.get(ws);
    if (!set) {
      set = new Set();
      kraftDatesByWeek.set(ws, set);
    }
    set.add(d);
  }
  let bestKraftDaysInWeek = 0;
  for (const set of kraftDatesByWeek.values()) {
    if (set.size > bestKraftDaysInWeek) bestKraftDaysInWeek = set.size;
  }

  // 4. Activities (runs / cardio)
  const activitiesList = Array.isArray(activities) ? activities.filter(Boolean) : [];
  let gpsCardioCount = 0;
  let longestRunKm = 0;
  let totalRunKm = 0;

  for (const act of activitiesList) {
    if (isIsoDate(act.date)) activeDates.add(act.date);
    if (isCardioLikeActivity(act)) gpsCardioCount += 1;
    if (isRunActivity(act)) {
      const km = distKmOf(act);
      if (km > longestRunKm) longestRunKm = km;
      totalRunKm += km;
    }
  }

  const activeIsoWeeks = new Set();
  for (const d of activeDates) {
    activeIsoWeeks.add(weekStart(d));
  }
  const activeIsoWeeksCount = activeIsoWeeks.size;
  const streakCount = Math.max(0, Math.floor(Number(streak?.count) || 0));
  const streakWeeks = Math.max(0, Math.floor(Number(streak?.weeks) || 0));
  const weeksProgress = Math.max(streakWeeks, activeIsoWeeksCount);

  const runSessionsCount = gpsCardioCount + cardioSessionCount;
  const longestRunRounded = Math.round(longestRunKm * 10) / 10;
  const totalRunRounded = Math.round(totalRunKm * 10) / 10;

  // 5. Personal records (avoid double-counting when both prs and logs exist)
  const prNames = new Set();
  if (Array.isArray(prs)) {
    for (const p of prs) {
      if (!p || !(Number(p.kg) > 0)) continue;
      const key = String(p.id ?? p.name ?? '').trim().toLowerCase();
      if (key) prNames.add(key);
    }
  }
  const prCount = Math.max(prNames.size, logPrExercises.size);

  // Also ensure plan parameter is safely tolerated (reserved for future lookup if needed)
  void plan;

  // 6. Fuel basic habit (Protein + Water on same day)
  const habitsObj = habits && typeof habits === 'object' && !Array.isArray(habits) ? habits : {};
  let fuelBothUnlocked = false;
  let hasProteinEver = false;
  let hasWaterEver = false;

  for (const dayHabits of Object.values(habitsObj)) {
    if (!dayHabits || typeof dayHabits !== 'object') continue;
    const p = Boolean(dayHabits.protein);
    const w = Boolean(dayHabits.water);
    if (p) hasProteinEver = true;
    if (w) hasWaterEver = true;
    if (p && w) fuelBothUnlocked = true;
  }

  const waterGoalL = Number(user?.prefs?.habits?.waterL) || 3.0;
  const waterGoalMl = Math.round(waterGoalL * 1000);
  const dailyDate = isIsoDate(dailyToday?.date) ? dailyToday.date : todayISO();
  const proteinHabitToday = Boolean(habitsObj[dailyDate]?.protein);
  const waterMlToday = Math.max(0, Number(dailyToday?.waterMl) || 0);
  const waterGoalMetToday = waterMlToday >= waterGoalMl;

  if (waterGoalMetToday) hasWaterEver = true;
  if (waterGoalMetToday && proteinHabitToday) fuelBothUnlocked = true;

  const fuelCurrent = fuelBothUnlocked ? 2 : ((hasProteinEver || hasWaterEver) ? 1 : 0);

  const items = [
    makeTrophy({
      id: 'first_workout',
      title: 'Erster Schritt',
      desc: 'Schließe deine erste Einheit oder einen Trainingstag mit Arbeitssätzen ab.',
      category: 'Start',
      icon: 'spark',
      current: workoutCount,
      target: 1,
      unlocked: workoutCount >= 1,
      progressLabel: `${Math.min(workoutCount, 1)} / 1 Einheit`,
    }),
    makeTrophy({
      id: 'week_warrior',
      title: 'Wochenkrieger',
      desc: 'Erledige alle geplanten Kraft-Einheiten in einer Woche.',
      category: 'Konstanz',
      icon: 'check',
      current: bestKraftDaysInWeek,
      target: weekWarriorTarget,
      unlocked: bestKraftDaysInWeek >= weekWarriorTarget,
      progressLabel: `${fmtInt(bestKraftDaysInWeek)} / ${fmtInt(weekWarriorTarget)} Einheiten`,
    }),
    makeTrophy({
      id: 'streak_7',
      title: '7-Tage-Serie',
      desc: 'Halte eine Serie von 7 aktiven Tagen am Stück.',
      category: 'Konstanz',
      icon: 'flame',
      current: streakCount,
      target: 7,
      unlocked: streakCount >= 7,
      progressLabel: `${fmtInt(streakCount)} / 7 Tage`,
    }),
    makeTrophy({
      id: 'weeks_4',
      title: 'Konstanz-Meister',
      desc: 'Bleib in 4 Wochen aktiv oder halte deine Wochenserie über 4 Wochen.',
      category: 'Konstanz',
      icon: 'trophy',
      current: weeksProgress,
      target: 4,
      unlocked: weeksProgress >= 4,
      progressLabel: `${fmtInt(weeksProgress)} / 4 Wochen`,
    }),
    makeTrophy({
      id: 'vol_10t',
      title: '10-Tonnen-Club',
      desc: 'Bewege insgesamt 10.000 kg Trainingsvolumen.',
      category: 'Kraft',
      icon: 'dumbbell',
      current: totalVolume,
      target: 10000,
      unlocked: totalVolume >= 10000,
      progressLabel: `${fmtInt(totalVolume)} / 10.000 kg`,
    }),
    makeTrophy({
      id: 'vol_50t',
      title: '50-Tonnen-Kraftwerk',
      desc: 'Erreiche 50.000 kg Gesamtvolumen in deinen Arbeitssätzen.',
      category: 'Kraft',
      icon: 'bolt',
      current: totalVolume,
      target: 50000,
      unlocked: totalVolume >= 50000,
      progressLabel: `${fmtInt(totalVolume)} / 50.000 kg`,
    }),
    makeTrophy({
      id: 'sets_100',
      title: '100 Arbeitssätze',
      desc: 'Logge insgesamt 100 Arbeitssätze ohne Aufwärmsätze.',
      category: 'Kraft',
      icon: 'dumbbell',
      current: totalWorkingSets,
      target: 100,
      unlocked: totalWorkingSets >= 100,
      progressLabel: `${fmtInt(totalWorkingSets)} / 100 Sätze`,
    }),
    makeTrophy({
      id: 'pr_hunter',
      title: 'PR-Jäger',
      desc: 'Setze für mindestens 3 Übungen einen dokumentierten Bestwert.',
      category: 'Kraft',
      icon: 'trophy',
      current: prCount,
      target: 3,
      unlocked: prCount >= 3,
      progressLabel: `${fmtInt(prCount)} / 3 Übungen`,
    }),
    makeTrophy({
      id: 'first_run',
      title: 'Erster Lauf',
      desc: 'Absolviere deinen ersten GPS-Lauf oder deine erste Cardio-Einheit.',
      category: 'Ausdauer',
      icon: 'run',
      current: runSessionsCount,
      target: 1,
      unlocked: runSessionsCount >= 1,
      progressLabel: `${Math.min(runSessionsCount, 1)} / 1 Lauf`,
    }),
    makeTrophy({
      id: 'run_5k',
      title: '5-km-Finisher',
      desc: 'Schließe einen Lauf über mindestens 5 km ab.',
      category: 'Ausdauer',
      icon: 'run',
      current: longestRunRounded,
      target: 5,
      unlocked: longestRunKm >= 5,
      progressLabel: `${fmtKm(longestRunRounded)} / 5 km`,
    }),
    makeTrophy({
      id: 'run_50k',
      title: '50-km-Läufer',
      desc: 'Sammle insgesamt 50 km Laufdistanz.',
      category: 'Ausdauer',
      icon: 'flame',
      current: totalRunRounded,
      target: 50,
      unlocked: totalRunKm >= 50,
      progressLabel: `${fmtKm(totalRunRounded)} / 50 km`,
    }),
    makeTrophy({
      id: 'fuel_pro',
      title: 'Protein- & Wasser-Profi',
      desc: 'Erreiche Protein- und Wasserziel gemeinsam an einem Tag.',
      category: 'Basics',
      icon: 'drop',
      current: fuelCurrent,
      target: 2,
      unlocked: fuelBothUnlocked,
      progressLabel: `${fuelCurrent} / 2 Basics`,
    }),
  ];

  const unlockedCount = items.filter(t => t.unlocked).length;
  let nextUp = null;
  for (const item of items) {
    if (item.unlocked) continue;
    if (!nextUp || item.pct > nextUp.pct) nextUp = item;
  }

  return {
    items,
    unlockedCount,
    totalCount: items.length,
    nextUp,
  };
}
