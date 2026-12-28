/* Unit tests for new shared modules: GPS/GPX, Foods seed, Athlete Intelligence & Adaptive TDEE. */

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildDemoRoute, computeCurrentPace, computePaceZones, computeRouteStats, computeRunningPRs,
  exportGPX, formatDuration, formatPace, haversineMeters, parseGPX,
} from '../../shared/gps.js';
import { SEED_FOODS } from '../../shared/foods-seed.js';
import {
  buildRecentActivitiesFeed, buildRunningPlanWeek, computeAdaptiveTDEE, computeAthleteInsight,
  computeEffectiveMacros, computeMuscleRecovery, computeNutritionSummary, computeReadiness,
  computeStrengthPeriodComparison, computeSuggestedMacros, RUNNING_PLANS,
} from '../../shared/intelligence.js';
import { addDays, groupExerciseSessions } from '../../shared/analytics.js';
import {
  ACCENT_THEMES, planDays, sanitizePrefs, SET_TYPES, validateDailyCheckin,
  validateFoodItem, validateGpsActivity, validateSavedMeal, validateWorkoutFeedback,
  weekSchedule, WORKOUT_FATIGUE_LEVELS, WORKOUT_PUMP_LEVELS,
} from '../../shared/validate.js';
import { parseBackup } from '../../shared/backup.js';
import { buildCustomSplit, PLAN_TEMPLATES } from '../../shared/seed-data.js';
import { buildLocalKellyReply, DEFAULT_KELLY_KNOWLEDGE } from '../../shared/kelly.js';
import { computeTrophies } from '../../shared/trophies.js';
import { listContextDocs, readContextDoc, retrieveRelevantContext, saveContextDoc } from '../kelly-context.js';

let passed = 0;
let failed = 0;

function check(label, fn) {
  try {
    fn();
    console.log(`  ok   ${label}`);
    passed++;
  } catch (e) {
    console.log(`  FAIL ${label}: ${e.message}`);
    failed++;
  }
}

console.log('\n## gps & gpx');
check('haversine computes ~111.2 km per degree latitude', () => {
  const d = haversineMeters(50, 6, 51, 6);
  assert.ok(d > 110500 && d < 112000, `got ${d}`);
});
check('demo route stats compute distance, pace, splits & kcal', () => {
  const pts = buildDemoRoute(1766760000000);
  const stats = computeRouteStats(pts, { weightKg: 90 });
  assert.ok(stats.distanceKm > 3 && stats.distanceKm < 8, `unexpected distance ${stats.distanceKm}`);
  assert.ok(stats.avgPaceS > 180 && stats.avgPaceS < 600, `unexpected pace ${stats.avgPaceS}`);
  assert.ok(stats.splits.length >= 3, 'expected at least 3 km splits');
  assert.ok(stats.kcal > 200, 'expected kcal > 200');
});
check('exportGPX -> parseGPX round-trips title and coordinates', () => {
  const pts = buildDemoRoute(1766760000000).slice(0, 12);
  const xml = exportGPX({ title: 'Rhein Runde', type: 'running', points: pts });
  const parsed = parseGPX(xml);
  assert.equal(parsed.name, 'Rhein Runde');
  assert.equal(parsed.points.length, 12);
  assert.ok(Math.abs(parsed.points[0].lat - pts[0].lat) < 0.0001);
});
check('parseGPX rejects invalid XML without track points', () => {
  assert.throws(() => parseGPX('<gpx></gpx>'));
});
check('formatPace and formatDuration render cleanly', () => {
  assert.equal(formatPace(312), '5:12 /km');
  assert.equal(formatPace(null), '—');
  assert.equal(formatDuration(1560), '26:00');
  assert.equal(formatDuration(3725), '1:02:05');
});
check('computeCurrentPace returns live pace from trailing window', () => {
  const pts = buildDemoRoute(1766760000000).slice(0, 15);
  const cp = computeCurrentPace(pts, 300);
  assert.ok(cp > 180 && cp < 600, `got ${cp}`);
});
check('computeRunningPRs aggregates longest run, best pace, fastest 1k & 5k', () => {
  const prs = computeRunningPRs([
    { distanceKm: 5.2, durationS: 1560, avgPaceS: 300, splits: [{ km: 1, paceSec: 290 }] },
    { distanceKm: 10.5, durationS: 3360, avgPaceS: 320, splits: [{ km: 1, paceSec: 280 }] },
  ]);
  assert.equal(prs.totalRuns, 2);
  assert.equal(prs.longestKm, 10.5);
  assert.equal(prs.bestPaceS, 300);
  assert.equal(prs.fastest1kS, 280);
  assert.ok(prs.fastest5kS > 1400 && prs.fastest10kS > 3000);
});
check('computePaceZones computes Riegel predictions and 4 training zones', () => {
  const out = computePaceZones(5, 1500); // 25:00 5K
  assert.equal(out.predictions.length, 4);
  assert.equal(out.zones.length, 4);
  assert.ok(out.predictions[1].timeS > out.predictions[0].timeS * 2);
});

console.log('\n## foods seed');
check('contains >= 50 curated German BLS foods with valid macros', () => {
  assert.ok(SEED_FOODS.length >= 50, `got ${SEED_FOODS.length}`);
  const ids = new Set();
  for (const f of SEED_FOODS) {
    assert.ok(!ids.has(f.id), `duplicate id ${f.id}`);
    ids.add(f.id);
    assert.ok(f.kcal >= 0 && f.kcal <= 1000, `bad kcal for ${f.name}`);
    assert.ok(f.prot >= 0 && f.prot <= 100, `bad prot for ${f.name}`);
  }
});

console.log('\n## athlete intelligence & adaptive TDEE');
check('computeReadiness scores higher with optimal ACWR + sleep + protein', () => {
  const high = computeReadiness({
    analytics: { load: { ratio: 1.05, status: 'optimal' } },
    habits: { '2026-12-25': { sleep: true, water: true }, '2026-12-26': { sleep: true, recovery: true } },
    nutritionToday: [{ prot: 160 }],
    macros: { prot: 180 },
    today: '2026-12-26',
  });
  const low = computeReadiness({
    analytics: { load: { ratio: 1.75, status: 'high' } },
    habits: { '2026-12-24': { sleep: false }, '2026-12-25': { sleep: false }, '2026-12-26': { sleep: false } },
    nutritionToday: [{ prot: 20 }],
    macros: { prot: 180 },
    today: '2026-12-26',
  });
  assert.ok(high.score >= 85 && low.score < 65, `high=${high.score}, low=${low.score}`);
});
check('computeAthleteInsight prioritizes pending proposals over other advice', () => {
  const out = computeAthleteInsight({
    pendingProposals: [{ id: 7, title: 'Volumen +2 Sätze', rationale: 'Starker Trend' }],
    readiness: { score: 88, label: 'Optimal' },
  });
  assert.equal(out.priority, 'proposal');
  assert.equal(out.proposalId, 7);
});
check('computeAdaptiveTDEE estimates true expenditure from trend weight + intake', () => {
  const weights = Array.from({ length: 14 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    kg: 92.0 - i * 0.07, // losing ~0.5 kg/wk
  }));
  const nutritionByDay = Array.from({ length: 14 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    kcal: 2200,
  }));
  const tdee = computeAdaptiveTDEE({ weights, nutritionByDay, fallbackKcal: 2200 });
  assert.equal(tdee.ready, true);
  assert.ok(tdee.estimatedTdee > 2400 && tdee.estimatedTdee < 3000, `got ${tdee.estimatedTdee}`);
});
check('computeAdaptiveTDEE guards against sparse data', () => {
  const res = computeAdaptiveTDEE({ weights: [{ date: '2026-12-01', kg: 92 }], nutritionByDay: [], fallbackKcal: 2300 });
  assert.equal(res.ready, false);
  assert.equal(res.estimatedTdee, 2300);
});

console.log('\n## validators');
check('sanitizePrefs validates uiConfig cleanly', () => {
  const p = sanitizePrefs({ uiConfig: { hideRir: true, defaultRestSec: 150, compactWorkout: true } });
  assert.equal(p.uiConfig.hideRir, true);
  assert.equal(p.uiConfig.defaultRestSec, 150);
  assert.throws(() => sanitizePrefs({ uiConfig: { defaultRestSec: 10 } }));
});
check('validateFoodItem and validateGpsActivity enforce bounds', () => {
  const f = validateFoodItem({ name: 'Test Skyr', kcal: 63, prot: 11, carb: 4, fat: 0.2 });
  assert.equal(f.name, 'Test Skyr');
  assert.throws(() => validateFoodItem({ name: '', kcal: 100 }));
  const a = validateGpsActivity({ title: 'Run', type: 'run', date: '2026-12-26', durationS: 1200 }, '2026-12-26');
  assert.equal(a.type, 'run');
});

console.log('\n## strength set types & muscle recovery');
check('SET_TYPES supports working, warmup, drop, and failure', () => {
  assert.deepEqual([...SET_TYPES], ['working', 'warmup', 'drop', 'failure']);
});
check('groupExerciseSessions counts drop and failure sets in volume while excluding warmup', () => {
  const sessions = groupExerciseSessions([
    { date: '2026-12-26', kg: 40, reps: 10, set_type: 'warmup' },
    { date: '2026-12-26', kg: 80, reps: 8, set_type: 'working' },
    { date: '2026-12-26', kg: 60, reps: 10, set_type: 'drop' },
    { date: '2026-12-26', kg: 50, reps: 6, set_type: 'failure' },
  ]);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].warmupCount, 1);
  assert.equal(sessions[0].setCount, 3);
  assert.equal(sessions[0].volume, 80 * 8 + 60 * 10 + 50 * 6);
});
check('computeMuscleRecovery classifies ermuedet, regeneriert, and bereit accurately', () => {
  const today = '2026-12-26';
  const plan = [{
    id: 'ok',
    exercises: [
      { id: 'bench', name: 'Bankdrücken', muscle: 'Brust' },
      { id: 'row', name: 'Rudern', muscle: 'Rücken' },
      { id: 'squat', name: 'Kniebeuge', muscle: 'Quadrizeps' },
    ],
  }];
  const logs = {
    ok: {
      bench: { history: [{ date: today, sets: [{ setType: 'working' }, { setType: 'failure' }] }] },
      row: { history: [{ date: addDays(today, -2), sets: [{ setType: 'working' }] }] },
      squat: { history: [{ date: addDays(today, -4), sets: [{ setType: 'drop' }] }] },
    },
  };
  const rec = computeMuscleRecovery({ logs, plan, today });
  const byName = Object.fromEntries(rec.map(r => [r.muscle, r]));
  assert.equal(byName.Brust.status, 'ermuedet');
  assert.equal(byName.Rücken.status, 'regeneriert');
  assert.equal(byName.Quadrizeps.status, 'bereit');
  assert.equal(byName.Waden.status, 'bereit');
  assert.equal(byName.Brust.pct, 20);
  assert.equal(byName.Rücken.pct, 75);
  assert.equal(byName.Quadrizeps.pct, 100);
});

check('computeStrengthPeriodComparison compares 7d/30d volume, sets & e1RM while ignoring warmups', () => {
  const today = '2026-12-27';
  const plan = [{
    id: 'ok',
    exercises: [{ id: 'bench', name: 'Bankdrücken' }],
  }];
  const logs = {
    ok: {
      bench: {
        history: [
          {
            date: addDays(today, -1), // current 7d
            sets: [
              { kg: 40, reps: 10, setType: 'warmup' },
              { kg: 80, reps: 8, setType: 'working' }, // e1RM ~101.3
            ],
          },
          {
            date: addDays(today, -9), // previous 7d
            sets: [
              { kg: 75, reps: 8, setType: 'working' }, // e1RM 95.0
            ],
          },
        ],
      },
    },
  };
  const w = computeStrengthPeriodComparison({ logs, plan, today, periodDays: 7 });
  assert.equal(w.current.sets, 1);
  assert.equal(w.current.volume, 640);
  assert.equal(w.previous.volume, 600);
  assert.equal(w.deltas.volumeDeltaPct, 7);
  assert.equal(w.exerciseProgress[0].name, 'Bankdrücken');
  assert.ok(w.exerciseProgress[0].deltaKg > 6);

  const m = computeStrengthPeriodComparison({ logs, plan, today, periodDays: 30 });
  assert.equal(m.current.sets, 2);
  assert.equal(m.current.trainingDays, 2);
});

check('computeNutritionSummary merges history and today entries and computes hit rate', () => {
  const today = '2026-12-27';
  const res = computeNutritionSummary({
    history: [
      { date: addDays(today, -1), kcal: 2200, prot: 180, carb: 220, fat: 65 },
      { date: addDays(today, -2), kcal: 2000, prot: 120, carb: 210, fat: 60 },
      { date: addDays(today, -10), kcal: 3000, prot: 200, carb: 300, fat: 90 }, // outside 7d
    ],
    todayEntries: [{ kcal: 2300, prot: 170, carb: 240, fat: 65 }],
    macros: { kcal: 2200, prot: 170 },
    today,
    days: 7,
  });
  assert.equal(res.trackedDays, 3);
  assert.equal(res.avgKcal, 2167);
  assert.equal(res.proteinHitDays, 2);
  assert.equal(res.proteinHitPct, 67);
  assert.equal(res.avgKcalDelta, -33);
});

console.log('\n## split templates & custom split builder');
check('PLAN_TEMPLATES includes ppl, ppl6, arnold, arnold6 alongside existing templates', () => {
  const keys = new Set(PLAN_TEMPLATES.map(t => t.key));
  for (const k of ['upperLower', 'fullBody', 'lowerUpper', 'home', 'ppl', 'ppl6', 'arnold', 'arnold6']) {
    assert.ok(keys.has(k), `missing template ${k}`);
  }
});
check('buildCustomSplit builds valid OK/UK, PPL, Arnold & Ganzkörper splits', () => {
  const okuk = buildCustomSplit({ splitType: 'upperLower', upperCount: 3, lowerCount: 1 });
  assert.equal(okuk.days.length, 4);
  assert.equal(okuk.subtitle, '4er Split · 3× OK / 1× UK');
  const vOkuk = planDays(okuk.days);
  assert.equal(weekSchedule(okuk.week, vOkuk.map(d => d.id)).length, 7);

  const ppl6 = buildCustomSplit({ splitType: 'ppl', pushCount: 2, pullCount: 2, legsCount: 2 });
  assert.equal(ppl6.days.length, 6);
  const vPpl6 = planDays(ppl6.days);
  assert.equal(weekSchedule(ppl6.week, vPpl6.map(d => d.id)).length, 7);

  const arn3 = buildCustomSplit({ splitType: 'arnold', chestBackCount: 1, shouldersArmsCount: 1, arnoldLegsCount: 1 });
  assert.equal(arn3.days.length, 3);
  const vArn3 = planDays(arn3.days);
  assert.equal(weekSchedule(arn3.week, vArn3.map(d => d.id)).length, 7);

  const arn6 = buildCustomSplit({ splitType: 'arnold', chestBackCount: 2, shouldersArmsCount: 2, arnoldLegsCount: 2 });
  assert.equal(arn6.days.length, 6);
  const vArn6 = planDays(arn6.days);
  assert.equal(weekSchedule(arn6.week, vArn6.map(d => d.id)).length, 7);

  const gk4 = buildCustomSplit({ splitType: 'fullBody', daysCount: 4 });
  assert.equal(gk4.days.length, 4);
  const vGk4 = planDays(gk4.days);
  assert.equal(weekSchedule(gk4.week, vGk4.map(d => d.id)).length, 7);
});

console.log('\n## fitness app upgrades (checkin, effective/suggested macros, running plans)');
check('sanitizePrefs validates trainingDayBonusKcal and weeklyRunKmGoal', () => {
  const p = sanitizePrefs({ uiConfig: { trainingDayBonusKcal: 250, weeklyRunKmGoal: 25.5 } });
  assert.equal(p.uiConfig.trainingDayBonusKcal, 250);
  assert.equal(p.uiConfig.weeklyRunKmGoal, 25.5);
  assert.throws(() => sanitizePrefs({ uiConfig: { trainingDayBonusKcal: 1200 } }));
  assert.throws(() => sanitizePrefs({ uiConfig: { weeklyRunKmGoal: 500 } }));
});
check('computeReadiness incorporates optional checkin data without breaking default', () => {
  const base = computeReadiness({ today: '2026-12-26' });
  const fresh = computeReadiness({ today: '2026-12-26', checkin: { sleepH: 8, energy: 5, soreness: 1 } });
  const tired = computeReadiness({ today: '2026-12-26', checkin: { sleepH: 5, energy: 2, soreness: 5 } });
  assert.ok(fresh.score > base.score, `expected fresh ${fresh.score} > base ${base.score}`);
  assert.ok(tired.score < base.score, `expected tired ${tired.score} < base ${base.score}`);
});
check('computeEffectiveMacros adds bonus kcal as carbs on training days', () => {
  const rest = computeEffectiveMacros({ macros: { kcal: 2200, prot: 170, carb: 230, fat: 65 }, isTrainingDay: false, trainingDayBonusKcal: 250 });
  const train = computeEffectiveMacros({ macros: { kcal: 2200, prot: 170, carb: 230, fat: 65 }, isTrainingDay: true, trainingDayBonusKcal: 250 });
  assert.equal(rest.kcal, 2200);
  assert.equal(rest.bonusKcal, 0);
  assert.equal(train.kcal, 2450);
  assert.equal(train.carb, 230 + Math.round(250 / 4));
  assert.equal(train.bonusKcal, 250);
});
check('computeSuggestedMacros keeps protein and adjusts carbs safely', () => {
  const next = computeSuggestedMacros({ targetKcal: 2600, currentMacros: { kcal: 2200, prot: 180, fat: 65 } });
  assert.equal(next.kcal, 2600);
  assert.equal(next.prot, 180);
  assert.equal(next.fat, 65);
  assert.equal(next.carb, Math.round((2600 - 180 * 4 - 65 * 9) / 4));
});
check('RUNNING_PLANS and buildRunningPlanWeek return structured sessions with timer presets', () => {
  assert.equal(RUNNING_PLANS.length, 3);
  const pace = computePaceZones(5, 1500);
  const w5 = buildRunningPlanWeek('5k', pace);
  const w10 = buildRunningPlanWeek('10k', pace);
  const whm = buildRunningPlanWeek('hm', pace);
  assert.ok(w5.length >= 3 && w5.some(s => s.preset?.rounds > 0));
  assert.ok(w10.length >= 4 && w10.some(s => s.preset?.rounds > 0));
  assert.ok(whm.length >= 4 && whm.some(s => s.preset?.rounds > 0));
});

console.log('\n## unified recent activities feed');
check('buildRecentActivitiesFeed merges strength logs, marks inProgress, and deduplicates server auto-cardio', () => {
  const plan = [{
    id: 'okA',
    name: 'Oberkörper A',
    abbr: 'OK A',
    sets: 6,
    exercises: [
      { id: 'bench', name: 'Bankdrücken', muscle: 'Brust' },
      { id: 'row', name: 'Rudern', muscle: 'Rücken' },
    ],
  }];
  const logs = {
    okA: {
      bench: {
        history: [
          { date: '2026-12-27', ts: 2000, sets: [{ kg: 40, reps: 10, setType: 'warmup' }, { kg: 80, reps: 8, setType: 'working' }] },
          { date: '2026-12-24', ts: 1000, sets: [{ kg: 77.5, reps: 8, setType: 'working' }, { kg: 77.5, reps: 8, setType: 'working' }] },
        ],
      },
      row: {
        history: [{ date: '2026-12-24', ts: 1100, sets: [{ kg: 60, reps: 10, setType: 'working' }] }],
      },
    },
  };
  const activities = [{
    id: 5,
    date: '2026-12-26',
    ts: 50000,
    type: 'run',
    workoutType: 'locker',
    title: 'Rhein-Runde',
    distanceKm: 5.2,
    durationS: 1800,
    avgPaceS: 346,
    elevGainM: 22,
    shoeId: 1,
    points: buildDemoRoute(1766760000000),
    splits: [{ km: 1, paceSec: 340 }],
  }];
  const sessions = [
    { id: 1, date: '2026-12-24', day_id: 'okA', sets: 3, planned: 6, completed: 2, volume: 1840, minutes: 42, ts: 1500 },
    // Auto-inserted duplicate cardio matching the 30-min GPS run
    { id: 2, date: '2026-12-26', day_id: 'cardio', sets: 0, planned: 0, completed: 1, volume: 0, minutes: 30, ts: 50200 },
    // Separate manual cardio session on same day (must stay!)
    { id: 3, date: '2026-12-26', day_id: 'cardio', sets: 0, planned: 0, completed: 1, volume: 0, minutes: 45, ts: 90000 },
  ];
  const shoes = [{ id: 1, name: 'Pegasus 41' }];

  const feed = buildRecentActivitiesFeed({ logs, sessions, plan, activities, shoes, today: '2026-12-27' });
  assert.equal(feed.length, 4, `expected 4 unique items, got ${feed.length}`);
  assert.equal(feed[0].kind, 'strength');
  assert.equal(feed[0].inProgress, true);
  assert.equal(feed[0].sets, 1);
  assert.equal(feed[0].volume, 640);
  // On 2026-12-26, ts=90000 manual cardio precedes ts=50000 run
  assert.equal(feed[1].kind, 'cardio');
  assert.equal(feed[1].minutes, 45);
  assert.equal(feed[2].kind, 'run');
  assert.equal(feed[2].shoeName, 'Pegasus 41');
  assert.ok(feed[2].points.length <= 56);
  // 2026-12-24 strength enriched with session minutes & 2 exercise bars
  assert.equal(feed[3].kind, 'strength');
  assert.equal(feed[3].minutes, 42);
  assert.equal(feed[3].bars.length, 2);
  assert.equal(feed[3].inProgress, false);
});

console.log('\n## accentTheme, daily check-in, workout feedback & saved meals');
check('sanitizePrefs validates accentTheme and falls back to orange', () => {
  assert.deepEqual([...ACCENT_THEMES], ['orange', 'neon']);
  assert.deepEqual([...WORKOUT_PUMP_LEVELS], ['wenig', 'optimal', 'stark']);
  assert.deepEqual([...WORKOUT_FATIGUE_LEVELS], ['frisch', 'mittel', 'hoch']);
  assert.equal(sanitizePrefs({ uiConfig: { accentTheme: 'neon' } }).uiConfig.accentTheme, 'neon');
  assert.equal(sanitizePrefs({ uiConfig: { accentTheme: 'orange' } }).uiConfig.accentTheme, 'orange');
  assert.equal(sanitizePrefs({ uiConfig: { accentTheme: 'lila' } }).uiConfig.accentTheme, 'orange');
  assert.equal(sanitizePrefs({ uiConfig: { hideRir: true } }).uiConfig.accentTheme, undefined);
});
check('validateDailyCheckin supports partial patches and rejects invalid values', () => {
  const partial = validateDailyCheckin({ waterMl: 2500, sleepH: 7.46 });
  assert.deepEqual(partial, { waterMl: 2500, sleepH: 7.5 });
  const cleared = validateDailyCheckin({ sleepH: null, energy: 4, soreness: null });
  assert.deepEqual(cleared, { sleepH: null, energy: 4, soreness: null });
  assert.throws(() => validateDailyCheckin({ waterMl: 12000 }));
  assert.throws(() => validateDailyCheckin({ waterMl: 250.5 }));
  assert.throws(() => validateDailyCheckin({ sleepH: 1.5 }));
  assert.throws(() => validateDailyCheckin({ energy: 6 }));
  assert.throws(() => validateDailyCheckin({ soreness: 0 }));
  assert.throws(() => validateDailyCheckin(null));
});
check('validateWorkoutFeedback validates date, dayId, pump and fatigue', () => {
  const ok = validateWorkoutFeedback({ date: '2026-12-27', dayId: 'okA', pump: 'stark', fatigue: 'mittel' });
  assert.deepEqual(ok, { date: '2026-12-27', dayId: 'okA', pump: 'stark', fatigue: 'mittel' });
  const partial = validateWorkoutFeedback({ date: '2026-12-27', dayId: 'okA', pump: null });
  assert.deepEqual(partial, { date: '2026-12-27', dayId: 'okA', pump: null });
  assert.throws(() => validateWorkoutFeedback({ date: 'invalid', dayId: 'okA' }));
  assert.throws(() => validateWorkoutFeedback({ date: '2026-12-27', dayId: '' }));
  assert.throws(() => validateWorkoutFeedback({ date: '2026-12-27', dayId: 'okA', pump: 'extrem' }));
  assert.throws(() => validateWorkoutFeedback({ date: '2026-12-27', dayId: 'okA', fatigue: 'kaputt' }));
});
check('validateSavedMeal validates fields, defaults mealKey and rejects bad input', () => {
  const m = validateSavedMeal({
    id: 'meal_1',
    name: 'Skyr Bowl',
    kcal: 420,
    prot: 38,
    carb: 45,
    fat: 8,
    grams: 350,
  });
  assert.deepEqual(m, {
    id: 'meal_1', name: 'Skyr Bowl', mealKey: 'snack', kcal: 420, prot: 38, carb: 45, fat: 8, grams: 350,
  });
  const m2 = validateSavedMeal({ name: 'Shake', mealKey: 'breakfast', kcal: 210, prot: 30, carb: 10, fat: 3 });
  assert.equal(m2.id, undefined);
  assert.equal(m2.grams, null);
  assert.equal(m2.mealKey, 'breakfast');
  assert.throws(() => validateSavedMeal({ name: '', kcal: 200 }));
  assert.throws(() => validateSavedMeal({ name: 'Bad', mealKey: 'midnight', kcal: 200 }));
  assert.throws(() => validateSavedMeal({ name: 'Bad', kcal: 6000 }));
  assert.throws(() => validateSavedMeal({ name: 'Bad', kcal: 200, grams: 0 }));
  assert.throws(() => validateSavedMeal({ id: 'bad/id with spaces', name: 'Bad', kcal: 200 }));
});
check('parseBackup round-trips dailyCheckins, workoutFeedback, savedMeals and stays backward compatible', () => {
  const parsedFull = parseBackup({
    version: 'training-app-v1',
    dailyCheckins: [{ date: '2026-12-27', water_ml: 2250, sleep_h: 7.5, energy: 4, soreness: 2, updated_at: 1000 }],
    workoutFeedback: [{ date: '2026-12-27', day_id: 'okA', pump: 'optimal', fatigue: 'frisch', updated_at: 2000 }],
    savedMeals: [{ id: 'sm_1', name: 'Haferbrei', meal_key: 'breakfast', kcal: 510, prot: 24, carb: 72, fat: 12, grams: 400, created_at: 3000 }],
  });
  assert.equal(parsedFull.dailyCheckins.length, 1);
  assert.equal(parsedFull.dailyCheckins[0].water_ml, 2250);
  assert.equal(parsedFull.workoutFeedback.length, 1);
  assert.equal(parsedFull.workoutFeedback[0].pump, 'optimal');
  assert.equal(parsedFull.savedMeals.length, 1);
  assert.equal(parsedFull.savedMeals[0].name, 'Haferbrei');

  const parsedOld = parseBackup({ version: 'training-app-v1', logs: [] });
  assert.deepEqual(parsedOld.dailyCheckins, []);
  assert.deepEqual(parsedOld.workoutFeedback, []);
  assert.deepEqual(parsedOld.savedMeals, []);
});

console.log('\n## sqlite migration & CRUD round-trip (isolated temp dir)');
const tmpDir = mkdtempSync(join(tmpdir(), 'training-app-test-'));
const prevDataDir = process.env.DATA_DIR;
process.env.DATA_DIR = tmpDir;
try {
  const dbMod = await import(`../db.js?t=${Date.now()}`);
  const {
    db, getDailyCheckin, getDbInfo, getRecentWorkoutFeedback, getWorkoutFeedback,
    listSavedMeals, removeSavedMeal, runMigrations, seedIfEmpty,
    upsertDailyCheckin, upsertSavedMeal, upsertWorkoutFeedback,
  } = dbMod;

  seedIfEmpty();
  runMigrations(); // idempotent re-run check

  check('getDbInfo reports schema version 3 and kelly_messages table', () => {
    const info = getDbInfo();
    assert.equal(info.engine, 'sqlite');
    assert.equal(info.file, 'training.db');
    assert.equal(info.schemaVersion, 3);
    assert.ok(info.tables >= 19);
    assert.ok(info.tableNames.includes('schema_migrations'));
    assert.ok(info.tableNames.includes('daily_checkins'));
    assert.ok(info.tableNames.includes('workout_feedback'));
    assert.ok(info.tableNames.includes('saved_meals'));
    assert.ok(info.tableNames.includes('kelly_messages'));
  });

  const users = db.prepare('SELECT id FROM users ORDER BY id ASC').all();
  const u1 = users[0].id;
  const u2 = users.length > 1 ? users[1].id : (() => {
    const r = db.prepare("INSERT INTO users (name, created_at) VALUES ('Test User 2', ?)").run(Date.now());
    return Number(r.lastInsertRowid);
  })();

  check('daily_checkins defaults and merges partial upserts', () => {
    assert.deepEqual(getDailyCheckin(u1, '2026-12-27'), {
      date: '2026-12-27', waterMl: 0, sleepH: null, energy: null, soreness: null,
    });
    const r1 = upsertDailyCheckin(u1, '2026-12-27', { waterMl: 1500, sleepH: 8.0 });
    assert.deepEqual(r1, { date: '2026-12-27', waterMl: 1500, sleepH: 8.0, energy: null, soreness: null });
    const r2 = upsertDailyCheckin(u1, '2026-12-27', { energy: 4, soreness: 2 });
    assert.deepEqual(r2, { date: '2026-12-27', waterMl: 1500, sleepH: 8.0, energy: 4, soreness: 2 });
  });

  check('workout_feedback merges partial upserts and lists recent', () => {
    assert.deepEqual(getWorkoutFeedback(u1, '2026-12-27', 'okA'), {
      date: '2026-12-27', dayId: 'okA', pump: null, fatigue: null,
    });
    upsertWorkoutFeedback(u1, '2026-12-27', 'okA', { pump: 'stark' });
    const merged = upsertWorkoutFeedback(u1, '2026-12-27', 'okA', { fatigue: 'hoch' });
    assert.deepEqual(merged, { date: '2026-12-27', dayId: 'okA', pump: 'stark', fatigue: 'hoch' });
    const recent = getRecentWorkoutFeedback(u1, 10);
    assert.equal(recent.length, 1);
    assert.equal(recent[0].dayId, 'okA');
    assert.equal(recent[0].pump, 'stark');
    assert.equal(recent[0].fatigue, 'hoch');
  });

  check('saved_meals isolates users against id collisions and supports remove', () => {
    const m1 = upsertSavedMeal(u1, {
      id: 'shared_id', name: 'User1 Meal', mealKey: 'lunch', kcal: 600, prot: 45, carb: 60, fat: 15, grams: 400,
    });
    const m2 = upsertSavedMeal(u2, {
      id: 'shared_id', name: 'User2 Meal', mealKey: 'dinner', kcal: 700, prot: 50, carb: 70, fat: 20, grams: 450,
    });
    assert.notEqual(m1.id, m2.id);
    assert.equal(listSavedMeals(u1).length, 1);
    assert.equal(listSavedMeals(u1)[0].name, 'User1 Meal');
    assert.equal(listSavedMeals(u2).length, 1);
    assert.equal(listSavedMeals(u2)[0].name, 'User2 Meal');

    assert.equal(removeSavedMeal(u2, m1.id), false);
    assert.equal(removeSavedMeal(u1, m1.id), true);
    assert.equal(listSavedMeals(u1).length, 0);
    assert.equal(listSavedMeals(u2).length, 1);
  });

  check('kelly_messages CRUD orders chronologically, isolates users and clears cleanly', () => {
    const { appendKellyMessage, listKellyMessages, clearKellyMessages } = dbMod;
    assert.deepEqual(listKellyMessages(u1), []);

    const m1 = appendKellyMessage(u1, {
      role: 'user',
      content: 'Wie plane ich Zone 2?',
      source: 'user',
      actions: [],
      matchedDocs: [],
      createdAt: 1000,
    });
    const m2 = appendKellyMessage(u1, {
      role: 'assistant',
      content: 'Etwa 80 % locker in Zone 2.',
      source: 'local',
      actions: [{ id: 'a1', kind: 'note', title: 'Test' }],
      matchedDocs: [{ filename: '03-laufen-ausdauer.md', title: 'Laufen, Zone 2 & Hybrid-Ausdauer' }],
      createdAt: 2000,
    });
    appendKellyMessage(u2, { role: 'user', content: 'Andere Nutzerin', source: 'user', createdAt: 1500 });

    const list1 = listKellyMessages(u1, 10);
    assert.equal(list1.length, 2);
    assert.equal(list1[0].id, m1.id);
    assert.equal(list1[1].id, m2.id);
    assert.equal(list1[1].source, 'local');
    assert.equal(list1[1].actions.length, 1);
    assert.equal(list1[1].matchedDocs[0].filename, '03-laufen-ausdauer.md');

    const latestOnly = listKellyMessages(u1, 1);
    assert.equal(latestOnly.length, 1);
    assert.equal(latestOnly[0].id, m2.id);

    assert.equal(listKellyMessages(u2).length, 1);
    assert.equal(clearKellyMessages(u1), 2);
    assert.equal(listKellyMessages(u1).length, 0);
    assert.equal(listKellyMessages(u2).length, 1);
  });

  db.close();
} finally {
  if (prevDataDir === undefined) delete process.env.DATA_DIR;
  else process.env.DATA_DIR = prevDataDir;
  rmSync(tmpDir, { recursive: true, force: true });
}

console.log('\n## kelly-context & shared kelly');
const emojiRe = /\p{Extended_Pictographic}/u;

check('default kelly-context docs list cleanly with README excluded from injection', () => {
  const docs = listContextDocs();
  assert.ok(docs.length >= 6, `expected >= 6 docs, got ${docs.length}`);
  const byName = Object.fromEntries(docs.map(d => [d.filename, d]));
  assert.equal(byName['00-persona.md'].injectable, true);
  assert.equal(byName['01-krafttraining.md'].injectable, true);
  assert.equal(byName['02-ernaehrung-makros.md'].injectable, true);
  assert.equal(byName['03-laufen-ausdauer.md'].injectable, true);
  assert.equal(byName['04-erholung-readiness.md'].injectable, true);
  assert.equal(byName['README.md'].injectable, false);
});

check('retrieveRelevantContext always includes 00-persona.md first and ranks matches', () => {
  const run = retrieveRelevantContext('Wie laufe ich Zone 2 und Intervalle?');
  assert.equal(run.matchedDocs[0].filename, '00-persona.md');
  assert.ok(run.matchedDocs.some(d => d.filename === '03-laufen-ausdauer.md'));
  assert.ok(run.systemText.includes('00-persona.md'));
  assert.ok(run.totalDocs >= 5);

  const nut = retrieveRelevantContext('Wie berechne ich meinen adaptiven TDEE und Protein?');
  assert.equal(nut.matchedDocs[0].filename, '00-persona.md');
  assert.equal(nut.matchedDocs[1].filename, '02-ernaehrung-makros.md');
});

check('kelly-context rejects path traversal and oversized saves', () => {
  assert.throws(() => readContextDoc('../db.js'));
  assert.throws(() => readContextDoc('sub/00-persona.md'));
  assert.throws(() => readContextDoc('..\\00-persona.md'));
  assert.throws(() => saveContextDoc('../evil.md', '# Bad'));
  assert.throws(() => saveContextDoc('sub/file.md', '# Bad'));
  assert.throws(() => saveContextDoc('notes.txt', '# Bad'));
  assert.throws(() => saveContextDoc('too-big.md', 'a'.repeat(33 * 1024)));
});

const tmpCtxDir = mkdtempSync(join(tmpdir(), 'kelly-ctx-test-'));
try {
  check('saveContextDoc persists valid markdown doc in isolated dir', () => {
    const saved = saveContextDoc('99-notizen.md', '# Eigene Notizen\n\nImmer sauber aufwärmen.', tmpCtxDir);
    assert.equal(saved.filename, '99-notizen.md');
    assert.equal(saved.title, 'Eigene Notizen');
    assert.equal(saved.injectable, true);
    const reread = readContextDoc('99-notizen.md', tmpCtxDir);
    assert.ok(reread.content.includes('Immer sauber aufwärmen.'));
    const listed = listContextDocs(tmpCtxDir);
    assert.equal(listed.length, 1);
    assert.equal(listed[0].filename, '99-notizen.md');
  });
} finally {
  rmSync(tmpCtxDir, { recursive: true, force: true });
}

check('DEFAULT_KELLY_KNOWLEDGE covers 00..04 with zero emojis', () => {
  assert.equal(DEFAULT_KELLY_KNOWLEDGE.length, 5);
  for (const doc of DEFAULT_KELLY_KNOWLEDGE) {
    assert.equal(doc.injectable, true);
    assert.equal(emojiRe.test(doc.title), false, `emoji in title ${doc.filename}`);
    assert.equal(emojiRe.test(doc.content), false, `emoji in content ${doc.filename}`);
  }
});

check('buildLocalKellyReply supports all 1-tap actions and knowledge answers without emojis', () => {
  const ctx = {
    user: { macros: { kcal: 2200, prot: 165, carb: 240, fat: 65 } },
    readiness: { score: 82, label: 'Optimal' },
    nutritionToday: [{ kcal: 1100, prot: 95, carb: 100, fat: 30 }],
    adaptiveTDEE: { ready: true, estimatedTdee: 2550, confidence: 'hoch' },
    dailyToday: { sleepH: 7.5, energy: 4, soreness: 2, waterMl: 2000 },
    recentActivities: [{ title: 'Rhein-Runde', date: '2026-12-27', distanceM: 6000, avgPaceS: 330 }],
  };

  const p = buildLocalKellyReply('Setze Protein auf 195 g', ctx);
  assert.equal(p.actions[0].kind, 'macros_update');
  assert.equal(p.actions[0].payload.prot, 195);
  assert.equal(emojiRe.test(p.reply), false);

  const k = buildLocalKellyReply('Ändere auf 2400 kcal', ctx);
  assert.equal(k.actions[0].kind, 'macros_update');
  assert.equal(k.actions[0].payload.kcal, 2400);

  const d = buildLocalKellyReply('Deload an', ctx);
  assert.equal(d.actions[0].kind, 'deload_toggle');
  assert.equal(d.actions[0].payload.enabled, true);

  const r = buildLocalKellyReply('Pause auf 150 s', ctx);
  assert.equal(r.actions[0].kind, 'prefs_update');
  assert.equal(r.actions[0].payload.uiConfig.defaultRestSec, 150);

  const ui = buildLocalKellyReply('Kompakt und RIR aus', ctx);
  assert.equal(ui.actions[0].kind, 'prefs_update');
  assert.equal(ui.actions[0].payload.uiConfig.compactWorkout, true);
  assert.equal(ui.actions[0].payload.uiConfig.hideRir, true);

  const m = buildLocalKellyReply('Logge 250 g Magerquark', ctx);
  assert.equal(m.actions[0].kind, 'add_nutrition');
  assert.equal(m.actions[0].payload.prot, 29);

  const w = buildLocalKellyReply('Trage einen Whey Shake ein', ctx);
  assert.equal(w.actions[0].kind, 'add_nutrition');
  assert.equal(w.actions[0].payload.prot, 25);

  const qRir = buildLocalKellyReply('Wie nutze ich RIR und Double Progression?', ctx);
  assert.equal(qRir.actions.length, 0);
  assert.ok(qRir.reply.includes('RIR'));
  assert.ok(qRir.matchedDocs.some(doc => doc.filename === '01-krafttraining.md'));
  assert.equal(emojiRe.test(qRir.reply), false);

  const qRun = buildLocalKellyReply('Was bringt Zone 2 beim Laufen?', ctx);
  assert.ok(qRun.reply.includes('Zone 2'));
  assert.ok(qRun.matchedDocs.some(doc => doc.filename === '03-laufen-ausdauer.md'));
  assert.equal(emojiRe.test(qRun.reply), false);

  const qTdee = buildLocalKellyReply('Wie funktioniert der adaptive TDEE?', ctx);
  assert.ok(qTdee.reply.includes('2550'));
  assert.ok(qTdee.matchedDocs.some(doc => doc.filename === '02-ernaehrung-makros.md'));

  const qSleep = buildLocalKellyReply('Wie hängen Schlaf und Readiness zusammen?', ctx);
  assert.ok(qSleep.reply.includes('7–9'));
  assert.ok(qSleep.matchedDocs.some(doc => doc.filename === '04-erholung-readiness.md'));

  const qKelly = buildLocalKellyReply('Wer bist du, Kelly, und wie funktioniert Hermes?', ctx);
  assert.ok(qKelly.reply.includes('Kelly'));
  assert.ok(qKelly.matchedDocs.some(doc => doc.filename === '00-persona.md'));
});

console.log('\n## trophies engine');
check('computeTrophies handles empty input safely with 12 locked items', () => {
  const res = computeTrophies({});
  assert.equal(res.totalCount, 12);
  assert.equal(res.items.length, 12);
  assert.equal(res.unlockedCount, 0);
  assert.ok(res.nextUp && res.nextUp.unlocked === false);
  for (const item of res.items) {
    assert.equal(item.unlocked, false);
    assert.equal(item.pct, 0);
    assert.equal(Number.isInteger(item.pct), true);
  }
});

check('computeTrophies unlocks expected trophies, ignores warmups, avoids double-count and selects nextUp', () => {
  const workingSet = { kg: 100, reps: 10, setType: 'working' };
  const warmupSet = { kg: 60, reps: 10, setType: 'warmup' };
  const res = computeTrophies({
    logs: {
      okA: {
        bench: {
          history: [
            { date: '2026-12-21', sets: [warmupSet, ...Array.from({ length: 6 }, () => workingSet)] }, // 6000 kg, 6 sets
          ],
        },
        row: {
          history: [
            { date: '2026-12-23', sets: Array.from({ length: 5 }, () => workingSet) }, // 5000 kg, 5 sets
          ],
        },
        squat: {
          history: [
            { date: '2026-12-25', sets: Array.from({ length: 90 }, () => ({ kg: 20, reps: 5, setType: 'working' })) }, // 9000 kg, 90 sets -> total 20000 kg, 101 sets
          ],
        },
      },
    },
    sessions: [
      // Overlapping session totals must not double-count volume or sets
      { date: '2026-12-21', day_id: 'okA', sets: 6, volume: 6000, completed: 1, minutes: 50 },
      { date: '2026-12-23', day_id: 'okA', sets: 5, volume: 5000, completed: 1, minutes: 45 },
    ],
    activities: [
      { id: 1, date: '2026-12-24', type: 'run', distanceKm: 6.2, durationS: 2100 },
    ],
    habits: {
      '2026-12-27': { protein: true },
    },
    dailyToday: { date: '2026-12-27', waterMl: 3000 },
    user: { prefs: { habits: { waterL: 3.0 } } },
    streak: { count: 7, weeks: 1 },
    prs: [
      { name: 'Bankdrücken', kg: 100 },
      { name: 'Rudern', kg: 100 },
      { name: 'Kniebeuge', kg: 120 },
    ],
    week: [
      { dow: 1, id: 'okA' },
      { dow: 2, id: 'rest' },
      { dow: 3, id: 'ukA' },
      { dow: 4, id: 'rest' },
      { dow: 5, id: 'okB' },
      { dow: 6, id: 'rest' },
      { dow: 0, id: 'ukB' },
    ],
  });

  const byId = Object.fromEntries(res.items.map(t => [t.id, t]));
  assert.equal(byId.first_workout.unlocked, true);
  assert.equal(byId.streak_7.unlocked, true);
  assert.equal(byId.vol_10t.unlocked, true);
  assert.equal(byId.vol_10t.current, 20000);
  assert.equal(byId.vol_50t.unlocked, false);
  assert.equal(byId.vol_50t.pct, 40);
  assert.equal(byId.sets_100.unlocked, true);
  assert.equal(byId.sets_100.current, 101);
  assert.equal(byId.pr_hunter.unlocked, true);
  assert.equal(byId.pr_hunter.current, 3);
  assert.equal(byId.first_run.unlocked, true);
  assert.equal(byId.run_5k.unlocked, true);
  assert.equal(byId.run_50k.unlocked, false);
  assert.equal(byId.run_50k.pct, 12);
  assert.equal(byId.week_warrior.unlocked, false);
  assert.equal(byId.week_warrior.current, 3);
  assert.equal(byId.week_warrior.target, 4);
  assert.equal(byId.week_warrior.pct, 75);
  assert.equal(byId.weeks_4.unlocked, false);
  assert.equal(byId.weeks_4.pct, 25);
  assert.equal(byId.fuel_pro.unlocked, true);
  assert.equal(res.unlockedCount, 8);
  assert.equal(res.nextUp.id, 'week_warrior');
  assert.equal(res.nextUp.pct, 75);
});

check('computeTrophies keeps zero emojis across all German copy', () => {
  const allowedIcons = new Set(['bolt', 'trophy', 'flame', 'dumbbell', 'run', 'drop', 'spark', 'check']);
  const res = computeTrophies({});
  for (const t of res.items) {
    assert.ok(allowedIcons.has(t.icon), `unexpected icon ${t.icon}`);
    assert.equal(emojiRe.test(t.title), false, `emoji in title ${t.id}`);
    assert.equal(emojiRe.test(t.desc), false, `emoji in desc ${t.id}`);
    assert.equal(emojiRe.test(t.category), false, `emoji in category ${t.id}`);
    assert.equal(emojiRe.test(t.progressLabel), false, `emoji in progressLabel ${t.id}`);
  }
});

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
