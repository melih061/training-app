/* Athlete Intelligence & Adaptive TDEE engine (zero dependencies).
   Turns passive analytics, habits, weight trends, and nutrition logs into
   concise, actionable coaching insights and Readiness scores. */

import { MAJOR_MUSCLES, muscleOf, secondaryMusclesOf } from './muscles.js';
import { addDays, dayNumber, epley1RM } from './analytics.js';
import { samplePoints } from './gps.js';

export function computeReadiness({
  analytics = null,
  habits = {},
  nutritionToday = [],
  macros = {},
  today = new Date().toLocaleDateString('sv-SE'),
  checkin = null,
} = {}) {
  let score = 76;
  const factors = [];

  // 1) Training load (ACWR)
  const acwrVal = Number(analytics?.load?.ratio);
  const acwrStatus = analytics?.load?.status;
  if (acwrStatus === 'optimal' || (Number.isFinite(acwrVal) && acwrVal >= 0.8 && acwrVal <= 1.3)) {
    score += 10;
    factors.push({ key: 'load', label: 'Belastung (ACWR)', value: acwrVal ? acwrVal.toFixed(2) : 'Optimal', impact: +10 });
  } else if (acwrStatus === 'high' || (Number.isFinite(acwrVal) && acwrVal > 1.5)) {
    score -= 14;
    factors.push({ key: 'load', label: 'Belastung (ACWR)', value: acwrVal ? `${acwrVal.toFixed(2)} hoch` : 'Hoch', impact: -14 });
  } else if (acwrStatus === 'moderate' || (Number.isFinite(acwrVal) && acwrVal > 1.3)) {
    score -= 4;
    factors.push({ key: 'load', label: 'Belastung (ACWR)', value: acwrVal ? `${acwrVal.toFixed(2)} erhöht` : 'Erhöht', impact: -4 });
  } else {
    factors.push({ key: 'load', label: 'Belastung (ACWR)', value: 'Aufbauphase', impact: 0 });
  }

  // 2) Sleep / recovery habits (today & yesterday)
  const todayHab = habits?.[today] || {};
  const recentDates = Object.keys(habits || {}).filter(d => d <= today).sort().slice(-3);
  const sleepDays = recentDates.filter(d => habits[d]?.sleep).length;
  const waterDays = recentDates.filter(d => habits[d]?.water).length;
  if (todayHab.sleep || sleepDays >= 2) {
    const boost = todayHab.sleep && sleepDays >= 2 ? 8 : 5;
    score += boost;
    factors.push({ key: 'sleep', label: 'Schlaf', value: `${sleepDays}/${Math.max(1, recentDates.length)} Tage`, impact: +boost });
  } else if (recentDates.length >= 2 && sleepDays === 0) {
    score -= 6;
    factors.push({ key: 'sleep', label: 'Schlaf', value: 'Offen', impact: -6 });
  }
  if (todayHab.recovery) {
    score += 4;
    factors.push({ key: 'recovery', label: 'Erholung', value: 'Erledigt', impact: +4 });
  }
  if (waterDays >= 2 || todayHab.water) {
    score += 2;
    factors.push({ key: 'water', label: 'Hydration', value: 'Im Plan', impact: +2 });
  }

  // 3) Protein & fuel compliance
  const protGoal = Number(macros?.prot) || 165;
  const loggedProt = (nutritionToday || []).reduce((a, e) => a + (Number(e.prot) || 0), 0);
  if (loggedProt >= protGoal * 0.85 || todayHab.protein) {
    score += 4;
    factors.push({ key: 'fuel', label: 'Protein', value: `${Math.round(loggedProt)} g`, impact: +4 });
  } else if (loggedProt > 0 && loggedProt < protGoal * 0.4) {
    score -= 2;
    factors.push({ key: 'fuel', label: 'Protein', value: `${Math.round(loggedProt)} / ${protGoal} g`, impact: -2 });
  }

  // 4) Optional daily subjective check-in (sleepH, energy 1-5, soreness 1-5)
  if (checkin && typeof checkin === 'object') {
    const sleepH = checkin.sleepH !== null && checkin.sleepH !== undefined && checkin.sleepH !== '' ? Number(checkin.sleepH) : NaN;
    if (Number.isFinite(sleepH)) {
      if (sleepH >= 7.5) {
        score += 4;
        factors.push({ key: 'checkin_sleep', label: 'Schlaf', value: `${sleepH} h`, impact: +4 });
      } else if (sleepH < 6) {
        score -= 6;
        factors.push({ key: 'checkin_sleep', label: 'Schlaf', value: `${sleepH} h`, impact: -6 });
      }
    }
    const soreness = checkin.soreness !== null && checkin.soreness !== undefined && checkin.soreness !== '' ? Number(checkin.soreness) : NaN;
    if (Number.isFinite(soreness) && soreness >= 4) {
      score -= 5;
      factors.push({ key: 'checkin_soreness', label: 'Muskelkater', value: `${soreness}/5`, impact: -5 });
    }
    const energy = checkin.energy !== null && checkin.energy !== undefined && checkin.energy !== '' ? Number(checkin.energy) : NaN;
    if (Number.isFinite(energy)) {
      if (energy >= 4) {
        score += 3;
        factors.push({ key: 'checkin_energy', label: 'Energie', value: `${energy}/5`, impact: +3 });
      } else if (energy <= 2) {
        score -= 4;
        factors.push({ key: 'checkin_energy', label: 'Energie', value: `${energy}/5`, impact: -4 });
      }
    }
  }

  score = Math.max(35, Math.min(99, Math.round(score)));
  const label = score >= 85 ? 'Optimal' : score >= 70 ? 'Bereit' : score >= 55 ? 'Moderat' : 'Erholung';
  return { score, label, factors };
}

export function computeAdaptiveTDEE({ weights = [], nutritionByDay = [], fallbackKcal = 2200 } = {}) {
  const sortedW = [...weights]
    .filter(w => Number.isFinite(Number(w.kg)) && w.date)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const validNut = nutritionByDay.filter(d => Number(d.kcal) >= 500);

  if (sortedW.length < 4 || validNut.length < 5) {
    return {
      ready: false,
      estimatedTdee: Math.round(fallbackKcal),
      avgIntake: validNut.length ? Math.round(validNut.reduce((a, d) => a + Number(d.kcal), 0) / validNut.length) : null,
      weeklyWeightDeltaKg: null,
      confidence: 'gering',
      reason: 'Mindestens 4 Gewichtseinträge und 5 getrackte Ernährungstage für echte TDEE-Schätzung nötig.',
    };
  }

  // Compute 7-day EMA trend at start and end of window
  const alpha = 0.25;
  let ema = Number(sortedW[0].kg);
  const emaSeries = [{ date: sortedW[0].date, kg: ema }];
  for (let i = 1; i < sortedW.length; i++) {
    ema = alpha * Number(sortedW[i].kg) + (1 - alpha) * ema;
    emaSeries.push({ date: sortedW[i].date, kg: ema });
  }

  const first = emaSeries[0];
  const last = emaSeries[emaSeries.length - 1];
  const spanDays = Math.max(1, Math.round((Date.parse(last.date) - Date.parse(first.date)) / 86400000));
  const deltaKg = last.kg - first.kg;
  const weeklyWeightDeltaKg = Math.round((deltaKg / Math.max(7, spanDays)) * 7 * 100) / 100;

  const avgIntake = Math.round(validNut.reduce((a, d) => a + Number(d.kcal), 0) / validNut.length);
  // 1 kg body tissue ≈ 7700 kcal
  const dailyEnergyBalance = (deltaKg * 7700) / Math.max(7, spanDays);
  const rawTdee = avgIntake - dailyEnergyBalance;
  const estimatedTdee = Math.round(Math.max(1400, Math.min(4800, rawTdee)));

  const confidence = validNut.length >= 12 && spanDays >= 14 ? 'hoch' : validNut.length >= 7 ? 'mittel' : 'gering';
  return {
    ready: true,
    estimatedTdee,
    avgIntake,
    weeklyWeightDeltaKg,
    confidence,
    reason: `Aus ${validNut.length} Tagen Fuel (${avgIntake} kcal/Tag) und ${weeklyWeightDeltaKg >= 0 ? '+' : ''}${weeklyWeightDeltaKg.toFixed(2)} kg/Woche Trendgewicht.`,
  };
}

export function computeAthleteInsight({
  analytics = null,
  plan = [],
  nutritionToday = [],
  macros = {},
  readiness = null,
  pendingProposals = [],
} = {}) {
  // Priority 0: Pending Hermes agent proposal ready to review
  if (pendingProposals.length > 0) {
    const p = pendingProposals[0];
    return {
      tag: 'Hermes Vorschlag',
      headline: p.title,
      detail: p.rationale || 'Ein Agenten-Vorschlag wartet auf deine Freigabe.',
      priority: 'proposal',
      proposalId: p.id,
    };
  }

  // Priority 1: High ACWR spike warning
  if (analytics?.load?.status === 'high' || Number(analytics?.load?.ratio) > 1.5) {
    return {
      tag: 'Athlete Intelligence',
      headline: `Belastung erhöht (ACWR ${Number(analytics.load.ratio).toFixed(2)}). Deload-Woche prüfen.`,
      detail: 'Dein 7-Tage-Volumen liegt deutlich über deinem 28-Tage-Schnitt. −30 % Volumen schützt Regeneration und Kraftzuwachs.',
      priority: 'load',
    };
  }

  // Priority 2: Plateau detected
  const plateau = (analytics?.exercises || []).find(ex => ex.plateau);
  if (plateau) {
    return {
      tag: 'Athlete Intelligence',
      headline: `${plateau.name} stagniert seit 6+ Wochen. Variation oder Deload testen.`,
      detail: 'Wechsle für 3 Wochen den Wiederholungsbereich oder tausche eine Assistenzübung, um einen neuen Reiz zu setzen.',
      priority: 'plateau',
    };
  }

  // Priority 3: Ready for progressive overload on a rising lift
  const rising = (analytics?.exercises || []).find(ex => ex.trend === 'up' && ex.sessions >= 2 && ex.mode !== 'time_sec');
  if (rising && (readiness?.score ?? 80) >= 70) {
    const step = rising.mode === 'bodyweight_plus' ? '+1,25 kg' : '+2,5 kg';
    return {
      tag: 'Athlete Intelligence',
      headline: `${rising.name} zeigt stabilen Trend. Heute ${step} testen.`,
      detail: `Readiness ${readiness?.score ?? 80} (${readiness?.label || 'Bereit'}). Bei sauberer Technik im Arbeitssatz den nächsten Schritt wagen.`,
      priority: 'progression',
    };
  }

  // Priority 4: Evening protein gap
  const protGoal = Number(macros?.prot) || 165;
  const loggedProt = (nutritionToday || []).reduce((a, e) => a + (Number(e.prot) || 0), 0);
  const gap = Math.round(protGoal - loggedProt);
  if (loggedProt > 0 && gap >= 40) {
    return {
      tag: 'Athlete Intelligence',
      headline: `Noch ${gap} g Protein bis zum Tagesziel.`,
      detail: '250 g Magerquark + 30 g Whey oder Skyr decken den Großteil in unter 2 Minuten.',
      priority: 'fuel',
    };
  }

  // Priority 5: First exercise of today's plan fallback
  const firstEx = plan?.[0]?.exercises?.[0]?.name;
  return {
    tag: 'Athlete Intelligence',
    headline: firstEx
      ? `Readiness ${readiness?.score ?? 80} · Fokus heute auf saubere Sätze bei ${firstEx}.`
      : `Readiness ${readiness?.score ?? 80} · Konstanz schlägt Perfektion.`,
    detail: 'Logge Sätze mit RIR, damit die Progression automatisch noch präziser berechnet wird.',
    priority: 'steady',
  };
}

export function computeMuscleRecovery({
  logs = {},
  plan = [],
  today = new Date().toLocaleDateString('sv-SE'),
} = {}) {
  const exMap = new Map();
  for (const day of plan || []) {
    for (const ex of day.exercises || []) {
      exMap.set(`${day.id}|${ex.id}`, ex);
    }
  }

  // Track latest working-set date and effective sets on that date per muscle
  const latestByMuscle = new Map();
  const record = (muscle, date, weight) => {
    if (!muscle) return;
    const cur = latestByMuscle.get(muscle);
    if (!cur || date > cur.lastDate) {
      latestByMuscle.set(muscle, { lastDate: date, lastSets: weight });
    } else if (date === cur.lastDate) {
      cur.lastSets += weight;
    }
  };

  for (const [dayId, dayObj] of Object.entries(logs || {})) {
    if (!dayObj || typeof dayObj !== 'object') continue;
    for (const [exId, exObj] of Object.entries(dayObj)) {
      const ex = exMap.get(`${dayId}|${exId}`);
      if (!ex) continue;
      const primary = muscleOf(ex);
      const secondaries = secondaryMusclesOf(ex);
      for (const h of exObj?.history || []) {
        if (!h?.date || h.date > today) continue;
        const workingCount = (h.sets || []).filter(s => (s?.setType ?? s?.set_type) !== 'warmup').length;
        if (workingCount <= 0) continue;
        record(primary, h.date, workingCount);
        for (const sec of secondaries) {
          record(sec, h.date, workingCount * 0.5);
        }
      }
    }
  }

  const todayNum = dayNumber(today);
  const rank = { ermuedet: 0, regeneriert: 1, bereit: 2 };

  return MAJOR_MUSCLES.map(muscle => {
    const info = latestByMuscle.get(muscle);
    const lastDate = info?.lastDate || null;
    const lastSets = info ? Math.round(info.lastSets * 10) / 10 : 0;
    const daysAgo = lastDate ? Math.max(0, todayNum - dayNumber(lastDate)) : null;

    let status, label, pct;
    if (daysAgo !== null && daysAgo <= 1) {
      status = 'ermuedet';
      label = 'Ermüdet';
      pct = daysAgo === 0 ? 20 : 45;
    } else if (daysAgo === 2) {
      status = 'regeneriert';
      label = 'Regeneriert';
      pct = 75;
    } else {
      status = 'bereit';
      label = 'Bereit';
      pct = 100;
    }

    return { muscle, daysAgo, lastDate, lastSets, status, label, pct };
  }).sort((a, b) => {
    const rDiff = rank[a.status] - rank[b.status];
    if (rDiff !== 0) return rDiff;
    if (a.daysAgo === null && b.daysAgo === null) return a.muscle.localeCompare(b.muscle, 'de');
    if (a.daysAgo === null) return 1;
    if (b.daysAgo === null) return -1;
    return a.daysAgo - b.daysAgo;
  });
}

export function computeStrengthPeriodComparison({
  logs = {},
  plan = [],
  today = new Date().toLocaleDateString('sv-SE'),
  periodDays = 7,
} = {}) {
  const days = Math.max(1, Math.round(Number(periodDays) || 7));
  const curStart = addDays(today, -(days - 1));
  const prevEnd = addDays(today, -days);
  const prevStart = addDays(today, -(days * 2 - 1));

  const exMap = new Map();
  for (const day of plan || []) {
    for (const ex of day.exercises || []) {
      exMap.set(`${day.id}|${ex.id}`, { ...ex, dayId: day.id });
    }
  }

  const makeBucket = () => ({ sets: 0, volume: 0, daySet: new Set(), exMap: new Map() });
  const cur = makeBucket();
  const prev = makeBucket();

  for (const [dayId, dayObj] of Object.entries(logs || {})) {
    if (!dayObj || typeof dayObj !== 'object') continue;
    for (const [exId, exObj] of Object.entries(dayObj)) {
      const key = `${dayId}|${exId}`;
      const exMeta = exMap.get(key);
      const exName = exMeta?.name || exId;
      for (const h of exObj?.history || []) {
        const date = h?.date;
        if (!date || date > today) continue;
        let bucket = null;
        if (date >= curStart && date <= today) bucket = cur;
        else if (date >= prevStart && date <= prevEnd) bucket = prev;
        if (!bucket) continue;

        const working = (h.sets || []).filter(s => (s?.setType ?? s?.set_type) !== 'warmup');
        if (!working.length) continue;

        bucket.daySet.add(date);
        let entry = bucket.exMap.get(key);
        if (!entry) {
          entry = { dayId, exId, name: exName, sets: 0, bestE1rm: null };
          bucket.exMap.set(key, entry);
        }

        for (const s of working) {
          const kg = Number(s?.kg) || 0;
          const reps = Number(s?.reps) || 0;
          bucket.sets += 1;
          bucket.volume += kg * reps;
          entry.sets += 1;
          if (kg > 0 && reps > 0 && reps <= 12) {
            const est = epley1RM(kg, reps);
            if (entry.bestE1rm === null || est > entry.bestE1rm) entry.bestE1rm = est;
          }
        }
      }
    }
  }

  const curVol = Math.round(cur.volume);
  const prevVol = Math.round(prev.volume);
  const curDays = cur.daySet.size;
  const prevDays = prev.daySet.size;

  const round1 = n => Math.round(n * 10) / 10;
  const exerciseProgress = [...cur.exMap.entries()]
    .map(([key, c]) => {
      const p = prev.exMap.get(key);
      const curBest = c.bestE1rm !== null ? round1(c.bestE1rm) : null;
      const prevBest = p && p.bestE1rm !== null ? round1(p.bestE1rm) : null;
      const deltaKg = curBest !== null && prevBest !== null ? round1(curBest - prevBest) : null;
      const deltaPct = deltaKg !== null && prevBest > 0 ? round1((deltaKg / prevBest) * 100) : null;
      return {
        name: c.name,
        dayId: c.dayId,
        exId: c.exId,
        currentBestE1rm: curBest,
        prevBestE1rm: prevBest,
        deltaKg,
        deltaPct,
        sets: c.sets,
      };
    })
    .sort((a, b) => {
      const aHas = a.deltaKg !== null;
      const bHas = b.deltaKg !== null;
      if (aHas && bHas && a.deltaKg !== b.deltaKg) return b.deltaKg - a.deltaKg;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return b.sets - a.sets;
    })
    .slice(0, 8);

  return {
    periodDays: days,
    current: { sets: cur.sets, volume: curVol, trainingDays: curDays },
    previous: { sets: prev.sets, volume: prevVol, trainingDays: prevDays },
    deltas: {
      setsDelta: cur.sets - prev.sets,
      daysDelta: curDays - prevDays,
      volumeDeltaPct: prevVol > 0 ? Math.round(((curVol - prevVol) / prevVol) * 100) : null,
    },
    exerciseProgress,
  };
}

export function computeNutritionSummary({
  history = [],
  todayEntries = [],
  macros = {},
  today = new Date().toLocaleDateString('sv-SE'),
  days = 7,
} = {}) {
  const span = Math.max(1, Math.round(Number(days) || 7));
  const since = addDays(today, -(span - 1));
  const byDate = new Map();

  for (const row of history || []) {
    const d = row?.date;
    if (!d || d < since || d > today || d === today) continue;
    byDate.set(d, {
      kcal: Number(row.kcal) || 0,
      prot: Number(row.prot) || 0,
      carb: Number(row.carb) || 0,
      fat: Number(row.fat) || 0,
    });
  }

  if (Array.isArray(todayEntries) && todayEntries.length > 0) {
    const sum = todayEntries.reduce(
      (a, e) => ({
        kcal: a.kcal + (Number(e.kcal) || 0),
        prot: a.prot + (Number(e.prot) || 0),
        carb: a.carb + (Number(e.carb) || 0),
        fat: a.fat + (Number(e.fat) || 0),
      }),
      { kcal: 0, prot: 0, carb: 0, fat: 0 }
    );
    byDate.set(today, sum);
  }

  const valid = [...byDate.values()].filter(d => d.kcal > 0 || d.prot > 0);
  const trackedDays = valid.length;
  const kcalGoal = Number(macros?.kcal) || 2200;
  const protGoal = Number(macros?.prot) || 165;

  if (!trackedDays) {
    return {
      days: span,
      trackedDays: 0,
      avgKcal: 0,
      avgProt: 0,
      avgCarb: 0,
      avgFat: 0,
      proteinHitDays: 0,
      proteinHitPct: 0,
      kcalOnTrackDays: 0,
      avgKcalDelta: null,
    };
  }

  const avgKcal = Math.round(valid.reduce((a, d) => a + d.kcal, 0) / trackedDays);
  const avgProt = Math.round(valid.reduce((a, d) => a + d.prot, 0) / trackedDays);
  const avgCarb = Math.round(valid.reduce((a, d) => a + d.carb, 0) / trackedDays);
  const avgFat = Math.round(valid.reduce((a, d) => a + d.fat, 0) / trackedDays);
  const proteinHitDays = valid.filter(d => d.prot >= protGoal * 0.85).length;
  const kcalOnTrackDays = valid.filter(d => d.kcal >= kcalGoal * 0.85 && d.kcal <= kcalGoal * 1.15).length;

  return {
    days: span,
    trackedDays,
    avgKcal,
    avgProt,
    avgCarb,
    avgFat,
    proteinHitDays,
    proteinHitPct: Math.round((proteinHitDays / trackedDays) * 100),
    kcalOnTrackDays,
    avgKcalDelta: avgKcal - kcalGoal,
  };
}

export function computeEffectiveMacros({
  macros = {},
  isTrainingDay = false,
  trainingDayBonusKcal = 0,
} = {}) {
  const baseKcal = Math.round(Number(macros?.kcal) || 2200);
  const prot = Math.round(Number(macros?.prot) || 165);
  const baseCarb = Math.round(Number(macros?.carb) || 240);
  const fat = Math.round(Number(macros?.fat) || 65);
  const bonusKcal = isTrainingDay && Number(trainingDayBonusKcal) > 0
    ? Math.round(Number(trainingDayBonusKcal))
    : 0;
  return {
    kcal: baseKcal + bonusKcal,
    prot,
    carb: baseCarb + Math.round(bonusKcal / 4),
    fat,
    bonusKcal,
  };
}

export function computeSuggestedMacros({ targetKcal, currentMacros = {} } = {}) {
  const kcal = Math.round(Math.max(1200, Math.min(6000, Number(targetKcal) || Number(currentMacros?.kcal) || 2200)));
  const prot = Math.round(Number(currentMacros?.prot) || 165);
  const fat = Math.round(Math.max(45, Number(currentMacros?.fat) || 65));
  const carb = Math.max(40, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kcal, prot, carb, fat };
}

export const RUNNING_PLANS = [
  { key: '5k', label: '5 km', weeks: 6, weeklyKm: '15–22 km', focus: 'Grundspeed & VO2max' },
  { key: '10k', label: '10 km', weeks: 8, weeklyKm: '22–34 km', focus: 'Schwelle & Tempohärte' },
  { key: 'hm', label: 'Halbmarathon', weeks: 10, weeklyKm: '30–48 km', focus: 'Ausdauer & Renntempo' },
];

export function buildRunningPlanWeek(planKey = '5k', paceData = null) {
  const zones = Array.isArray(paceData?.zones) ? paceData.zones : [];
  const zByKey = Object.fromEntries(zones.map(z => [z.key, z]));
  const fmtS = s => {
    if (!Number.isFinite(s) || s <= 0) return null;
    const m = Math.floor(s / 60);
    const sc = Math.round(s % 60);
    return `${m}:${String(sc).padStart(2, '0')}`;
  };
  const rangeOf = (key, fallback) => {
    const z = zByKey[key];
    if (!z) return fallback;
    const a = fmtS(z.minPaceS);
    const b = fmtS(z.maxPaceS);
    return a && b ? `${a}–${b} /km` : fallback;
  };

  const easyPace = rangeOf('easy', 'Zone 2 locker');
  const tempoPace = rangeOf('tempo', 'Schwellentempo');
  const intervalPace = rangeOf('interval', 'VO2max-Tempo');

  if (planKey === '10k') {
    return [
      { id: '10k-easy', day: 'Di', title: 'Lockerer Dauerlauf', detail: '6 km · Zone 2', pace: easyPace, preset: null },
      { id: '10k-iv', day: 'Do', title: '5×1 km Intervalle', detail: '2 km Einlaufen · 90 s Trabpause', pace: intervalPace, preset: { rounds: 5, workSec: 270, restSec: 90 } },
      { id: '10k-tempo', day: 'Sa', title: 'Tempodauerlauf', detail: '4 km flott + 2 km auslaufen', pace: tempoPace, preset: null },
      { id: '10k-long', day: 'So', title: 'Langer Lauf', detail: '10–12 km gleichmäßig', pace: easyPace, preset: null },
    ];
  }
  if (planKey === 'hm') {
    return [
      { id: 'hm-easy', day: 'Di', title: 'Regenerationslauf', detail: '7 km · sehr entspannt', pace: easyPace, preset: null },
      { id: 'hm-iv', day: 'Do', title: '6×1 km Schwelle', detail: '2 km Einlaufen · 75 s Pause', pace: tempoPace, preset: { rounds: 6, workSec: 280, restSec: 75 } },
      { id: 'hm-med', day: 'Sa', title: 'HM-Renntempo', detail: '8–10 km progressiv', pace: tempoPace, preset: null },
      { id: 'hm-long', day: 'So', title: 'Langer Lauf', detail: '14–18 km ruhig aufbauen', pace: easyPace, preset: null },
    ];
  }
  return [
    { id: '5k-easy', day: 'Di', title: 'Lockerer Dauerlauf', detail: '4–5 km · Zone 2', pace: easyPace, preset: null },
    { id: '5k-iv', day: 'Do', title: '6×400 m Intervalle', detail: '1,5 km Einlaufen · 90 s Pause', pace: intervalPace, preset: { rounds: 6, workSec: 105, restSec: 90 } },
    { id: '5k-long', day: 'So', title: 'Langer Lauf', detail: '7–8 km entspannt', pace: easyPace, preset: null },
  ];
}

/* Unified chronological feed combining strength logs/sessions, GPS activities,
   and manual cardio sessions (deduplicating server auto-inserted cardio rows). */
export function buildRecentActivitiesFeed({
  logs = {},
  sessions = [],
  plan = [],
  activities = [],
  shoes = [],
  today = null,
} = {}) {
  const planMap = new Map();
  const exMetaMap = new Map();
  for (const d of plan || []) {
    planMap.set(d.id, d);
    (d.exercises || []).forEach((ex, idx) => {
      exMetaMap.set(`${d.id}\0${ex.id}`, { name: ex.name, muscle: ex.muscle || muscleOf(ex), order: idx });
    });
  }
  const shoeMap = new Map((shoes || []).map(s => [s.id, s.name]));

  // 1) Aggregate strength workouts from set logs keyed by date + dayId
  const strengthMap = new Map();
  for (const [dayId, dayObj] of Object.entries(logs || {})) {
    if (!dayObj || typeof dayObj !== 'object') continue;
    for (const [exId, exObj] of Object.entries(dayObj)) {
      const meta = exMetaMap.get(`${dayId}\0${exId}`) || { name: exId, muscle: '', order: 999 };
      for (const h of exObj?.history || []) {
        if (!h?.date) continue;
        const working = (h.sets || []).filter(s => (s?.setType ?? s?.set_type) !== 'warmup');
        if (!working.length) continue;
        const key = `${h.date}\0${dayId}`;
        if (!strengthMap.has(key)) {
          const day = planMap.get(dayId);
          strengthMap.set(key, {
            id: `str-${h.date}-${dayId}`,
            kind: 'strength',
            date: h.date,
            dayId,
            title: day?.name || dayId,
            abbr: day?.abbr || dayId.slice(0, 4).toUpperCase(),
            sets: 0,
            volume: 0,
            minutes: 0,
            planned: day?.sets || 0,
            completed: 0,
            hasFinishedSession: false,
            inProgress: false,
            ts: 0,
            exMap: new Map(),
          });
        }
        const entry = strengthMap.get(key);
        entry.ts = Math.max(entry.ts, Number(h.ts) || 0);
        const exVol = working.reduce((a, s) => a + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0);
        entry.sets += working.length;
        entry.volume += exVol;
        const curEx = entry.exMap.get(exId) || {
          exId,
          name: meta.name,
          muscle: meta.muscle,
          order: meta.order,
          sets: 0,
          volume: 0,
        };
        curEx.sets += working.length;
        curEx.volume += exVol;
        entry.exMap.set(exId, curEx);
      }
    }
  }

  // Enrich strength workouts with finished session records (and fallback rows)
  const manualCardio = [];
  for (const s of sessions || []) {
    const dayId = s.day_id ?? s.dayId;
    if (!s?.date || !dayId) continue;
    if (dayId === 'cardio') {
      manualCardio.push(s);
      continue;
    }
    const key = `${s.date}\0${dayId}`;
    if (strengthMap.has(key)) {
      const entry = strengthMap.get(key);
      entry.minutes += Number(s.minutes) || 0;
      entry.planned = Number(s.planned) || entry.planned;
      entry.completed = Math.max(entry.completed, Number(s.completed) || 0);
      entry.hasFinishedSession = true;
      entry.ts = Math.max(entry.ts, Number(s.ts) || 0);
    } else if ((Number(s.sets) || 0) > 0 || (Number(s.minutes) || 0) > 0) {
      const day = planMap.get(dayId);
      strengthMap.set(key, {
        id: `str-${s.date}-${dayId}`,
        kind: 'strength',
        date: s.date,
        dayId,
        title: day?.name || dayId,
        abbr: day?.abbr || dayId.slice(0, 4).toUpperCase(),
        sets: Number(s.sets) || 0,
        volume: Math.round(Number(s.volume) || 0),
        minutes: Number(s.minutes) || 0,
        planned: Number(s.planned) || day?.sets || 0,
        completed: Number(s.completed) || 0,
        hasFinishedSession: true,
        inProgress: false,
        ts: Number(s.ts) || 0,
        exMap: new Map(),
      });
    }
  }

  const strengthItems = [...strengthMap.values()].map(entry => {
    const sortedEx = [...entry.exMap.values()].sort((a, b) => a.order - b.order);
    const bars = sortedEx.slice(0, 6).map(x => ({
      label: x.name,
      muscle: x.muscle,
      volume: Math.round(x.volume),
      sets: x.sets,
    }));
    const { exMap: _drop, ...rest } = entry;
    return {
      ...rest,
      volume: Math.round(entry.volume),
      exerciseCount: sortedEx.length || entry.completed,
      inProgress: !entry.hasFinishedSession && Boolean(today) && entry.date === today,
      bars,
    };
  });

  // 2) GPS activities (runs, walks, rides, hikes)
  const runItems = (activities || []).map(act => ({
    id: `run-${act.id ?? `${act.date}-${act.ts}`}`,
    kind: 'run',
    date: act.date,
    ts: Number(act.ts) || 0,
    title: act.title || 'Lauf',
    type: act.type || 'run',
    workoutType: act.workoutType || 'locker',
    distanceKm: Math.round((Number(act.distanceKm) || (Number(act.distanceM) || 0) / 1000) * 100) / 100,
    durationS: Number(act.durationS) || 0,
    avgPaceS: act.avgPaceS ?? null,
    elevGainM: Math.round(Number(act.elevGainM) || 0),
    kcal: Math.round(Number(act.kcal) || 0),
    rpe: act.rpe ?? null,
    shoeName: act.shoeId ? (shoeMap.get(act.shoeId) || null) : null,
    points: samplePoints(act.points || [], 56),
    splits: Array.isArray(act.splits) ? act.splits : [],
    rawActivity: act,
  }));

  // 3) Manual cardio sessions, skipping duplicates auto-created by server/routes/activities.js
  const consumedRunIdx = new Set();
  const cardioItems = [];
  for (let i = 0; i < manualCardio.length; i++) {
    const s = manualCardio[i];
    const sMin = Number(s.minutes) || 0;
    const sTs = Number(s.ts) || 0;
    const matchIdx = runItems.findIndex((act, rIdx) => {
      if (consumedRunIdx.has(rIdx) || act.date !== s.date) return false;
      const actMin = Math.round((act.durationS || 0) / 60);
      const tsMatch = sTs > 0 && act.ts > 0 && Math.abs(sTs - act.ts) < 15000;
      const minMatch = sMin > 0 && Math.abs(sMin - actMin) <= 1;
      return tsMatch || minMatch;
    });
    if (matchIdx !== -1) {
      consumedRunIdx.add(matchIdx);
      continue;
    }
    cardioItems.push({
      id: `cardio-${s.id ?? `${s.date}-${i}`}`,
      kind: 'cardio',
      date: s.date,
      ts: sTs,
      title: 'Ausdauer · Zone 2',
      minutes: sMin,
    });
  }

  return [...strengthItems, ...runItems, ...cardioItems].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.ts || 0) - (a.ts || 0)
  );
}
