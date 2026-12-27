/* Unit tests for analytics, muscles, streaks & backup maths.
   Run: node server/test/analytics.test.mjs */
import assert from 'node:assert/strict';
import {
  acuteChronicRatio, epley1RM, groupExerciseSessions, isE1RMReliable, linreg,
  personalRecords, repRangeSplit, strengthIndex, summariseExercise,
} from '../../shared/analytics.js';
import { inferMuscle, muscleOf, secondaryMusclesOf } from '../../shared/muscles.js';
import { buildAnalytics, computeStreak, computeWeightTrend } from '../../shared/report.js';
import { alternativesFor, EXERCISE_LIBRARY, isBarbellExercise } from '../../shared/exercises.js';
import { parseBackup } from '../../shared/backup.js';
import { UPPER_LOWER_WEEK } from '../../shared/seed-data.js';
import {
  aggregateShoppingList, platesPerSide, progressionTarget, warmupSetsFor,
} from '../../client/src/util.js';

let pass = 0, fail = 0;
function t(label, fn) {
  try { fn(); pass++; console.log(`  ok   ${label}`); }
  catch (e) { fail++; console.log(`  FAIL ${label}\n       ${e.message}`); }
}
const near = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) < eps, `${a} !== ${b}`);

console.log('\n## e1RM');
t('a logged single is its own 1RM', () => assert.equal(epley1RM(100, 1), 100));
t('Epley: 100kg x 10 -> 133.3', () => near(epley1RM(100, 10), 133.33));
t('Epley: 60kg x 5 -> 70', () => near(epley1RM(60, 5), 70));
t('zero weight yields no estimate', () => assert.equal(epley1RM(0, 12), 0));
t('zero reps yields no estimate', () => assert.equal(epley1RM(80, 0), 0));
t('negative input is not trusted', () => assert.equal(epley1RM(-50, 5), 0));
t('high reps (>12) flagged unreliable', () => {
  assert.equal(isE1RMReliable(40, 12), true);
  assert.equal(isE1RMReliable(40, 13), false);
});
t('heavier set wins even with fewer reps', () => {
  assert.ok(epley1RM(120, 3) > epley1RM(100, 5));
});

console.log('\n## linear regression');
t('perfect line recovers slope', () => {
  const fit = linreg([{ x: 0, y: 10 }, { x: 1, y: 12 }, { x: 2, y: 14 }]);
  near(fit.slope, 2); near(fit.r2, 1);
});
t('flat line has zero slope', () => {
  const fit = linreg([{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }]);
  near(fit.slope, 0);
});
t('single point has no slope', () => assert.equal(linreg([{ x: 1, y: 1 }]), null));
t('identical x values have no slope', () => assert.equal(linreg([{ x: 3, y: 1 }, { x: 3, y: 9 }]), null));
t('noisy data lowers r2', () => {
  const fit = linreg([{ x: 0, y: 10 }, { x: 1, y: 30 }, { x: 2, y: 12 }, { x: 3, y: 28 }]);
  assert.ok(fit.r2 < 0.5, `r2 was ${fit.r2}`);
});

console.log('\n## session grouping & warm-up filtering');
const rows = [
  { date: '2026-07-06', kg: 30, reps: 10, set_type: 'warmup' },
  { date: '2026-07-06', kg: 60, reps: 8, set_type: 'working' },
  { date: '2026-07-06', kg: 60, reps: 7, set_type: 'working' },
  { date: '2026-07-13', kg: 65, reps: 8 },
  { date: '2026-07-20', kg: 70, reps: 8 },
];
t('groups by day and excludes warm-ups from setCount & volume', () => {
  const s = groupExerciseSessions(rows);
  assert.equal(s.length, 3);
  assert.equal(s[0].date, '2026-07-06');
  assert.equal(s[0].setCount, 2);
  assert.equal(s[0].warmupCount, 1);
  assert.equal(s[0].volume, 60 * 8 + 60 * 7);
});
t('best working set drives e1RM', () => {
  const s = groupExerciseSessions(rows);
  near(s[0].e1rm, epley1RM(60, 8));
  assert.deepEqual(s[0].bestSet, { kg: 60, reps: 8 });
});
t('bodyweight_plus adds bodyweight to external load in e1RM', () => {
  const s = groupExerciseSessions([
    { date: '2026-07-06', kg: 10, reps: 8 },
    { date: '2026-07-13', kg: 15, reps: 6 },
  ], { mode: 'bodyweight_plus', bodyweight: 80 });
  // (80+10)*(1+8/30) = 114.0 vs (80+15)*(1+6/30) = 114.0 -> equal real strength, not fake +42% jump
  near(s[0].e1rm, 114, 0.2);
  near(s[1].e1rm, 114, 0.2);
});
t('time_sec mode tracks seconds without e1RM', () => {
  const s = groupExerciseSessions([
    { date: '2026-07-06', kg: 0, reps: 45 },
    { date: '2026-07-13', kg: 0, reps: 55 },
    { date: '2026-07-20', kg: 0, reps: 65 },
  ], { mode: 'time_sec' });
  const sum = summariseExercise(s, { mode: 'time_sec' });
  assert.equal(sum.kind, 'timed');
  assert.equal(sum.unit, 'Sek.');
  assert.equal(sum.delta, 20);
  assert.equal(sum.status, 'steigend');
});

console.log('\n## exercise summary');
t('reports gain and positive weekly slope', () => {
  const s = summariseExercise(groupExerciseSessions(rows));
  assert.equal(s.kind, 'loaded');
  assert.equal(s.unit, 'kg');
  assert.ok(s.delta > 0);
  assert.equal(s.status, 'steigend');
});
t('bodyweight work falls back to reps', () => {
  const bw = groupExerciseSessions([
    { date: '2026-07-06', kg: 0, reps: 8 },
    { date: '2026-07-13', kg: 0, reps: 10 },
    { date: '2026-07-20', kg: 0, reps: 12 },
  ]);
  const s = summariseExercise(bw);
  assert.equal(s.kind, 'bodyweight');
  assert.equal(s.unit, 'Wdh');
  assert.equal(s.delta, 4);
  assert.equal(s.status, 'steigend');
});
t('declining lift is reported as falling', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 80, reps: 8 },
    { date: '2026-07-13', kg: 75, reps: 8 },
    { date: '2026-07-20', kg: 70, reps: 8 },
  ]));
  assert.equal(s.status, 'fallend');
});
t('unchanged load is stable', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 80, reps: 8 },
    { date: '2026-07-13', kg: 80, reps: 8 },
    { date: '2026-07-20', kg: 80, reps: 8 },
  ]));
  assert.equal(s.status, 'stabil');
});
t('high-rep loaded lift tracks topWeight', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 20, reps: 25 },
    { date: '2026-07-13', kg: 25, reps: 25 },
    { date: '2026-07-20', kg: 30, reps: 25 },
  ]));
  assert.equal(s.metricKind, 'topWeight');
  assert.equal(s.delta, 10);
});
t('long stall flags a plateau', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-05-01', kg: 100, reps: 5 },
    { date: '2026-05-15', kg: 100, reps: 5 },
    { date: '2026-06-15', kg: 100, reps: 5 },
    { date: '2026-07-20', kg: 100, reps: 5 },
  ]));
  assert.equal(s.plateau, true);
});

console.log('\n## strength index & PRs');
t('index averages normalized gains', () => {
  const idx = strengthIndex([
    { measuredCount: 3, first: { value: 100 }, last: { value: 110 }, delta: 10 },
    { measuredCount: 3, first: { value: 50 }, last: { value: 55 }, delta: 5 },
  ]);
  near(idx.current, 110);
  assert.equal(idx.improved, 2);
});
t('PRs record every new best in order', () => {
  const prs = personalRecords({ exerciseId: 'a', name: 'Test' }, groupExerciseSessions(rows));
  assert.equal(prs.length, 3);
  assert.equal(prs[0].isFirst, true);
  assert.ok(prs[2].delta > 0);
});

console.log('\n## training load (Uncoupled ACWR + 28d guard)');
t('week 1 returns aufbauphase instead of false high alarm', () => {
  const l = acuteChronicRatio({ '2026-07-26': 2000, '2026-07-28': 2000 }, '2026-07-28');
  assert.equal(l.status, 'aufbauphase');
  assert.equal(l.ratio, null);
});
t('steady 28-day load lands in optimal band', () => {
  const daily = {};
  for (let i = 0; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 1000;
  const l = acuteChronicRatio(daily, '2026-07-28');
  near(l.ratio, 1, 0.02);
  assert.equal(l.status, 'optimal');
});
t('sudden spike after baseline is flagged high', () => {
  const daily = {};
  for (let i = 0; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 100;
  for (let i = 21; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 1000;
  const l = acuteChronicRatio(daily, '2026-07-28');
  assert.ok(l.ratio > 1.5);
  assert.equal(l.status, 'hoch');
});
t('no history yields keine daten', () => {
  const l = acuteChronicRatio({}, '2026-07-28');
  assert.equal(l.ratio, null);
  assert.equal(l.status, 'keine daten');
});

console.log('\n## plan-aware streak & 7d weight trend');
t('planned rest & cardio days do not break streak', () => {
  // 2026-07-20 is Mon, 21 Tue, 22 Wed(rest), 23 Thu, 24 Fri, 25 Sat(cardio), 26 Sun(rest), 27 Mon
  const logs = [
    { date: '2026-07-20', kg: 50, reps: 8 },
    { date: '2026-07-21', kg: 50, reps: 8 },
    { date: '2026-07-23', kg: 50, reps: 8 },
    { date: '2026-07-24', kg: 50, reps: 8 },
    { date: '2026-07-27', kg: 50, reps: 8 },
  ];
  const s = computeStreak(logs, '2026-07-27', UPPER_LOWER_WEEK);
  assert.equal(s.count, 5, `expected 5 bridged training days, got ${s.count}`);
  assert.ok(s.weeks >= 1, `expected ≥1 consistent week, got ${s.weeks}`);
});
t('7-day moving average smooths daily fluctuations', () => {
  const tr = computeWeightTrend([
    { date: '2026-07-20', kg: 95.0 },
    { date: '2026-07-22', kg: 94.0 },
    { date: '2026-07-24', kg: 94.5 },
  ]);
  near(tr.avg7d, 94.5, 0.05);
});

console.log('\n## rep ranges');
t('splits sets and ignores warm-ups & timed exercises', () => {
  const split = repRangeSplit([
    { reps: 10, set_type: 'warmup' },
    { reps: 60, mode: 'time_sec' },
    { reps: 3 }, { reps: 8 }, { reps: 10 }, { reps: 20 },
  ]);
  assert.equal(split[0].sets, 1);
  assert.equal(split[1].sets, 2);
  assert.equal(split[2].sets, 1);
  assert.equal(split[1].pct, 50);
});

console.log('\n## muscle mapping (shadowing fixes + Quad/Hamstring split + synergists)');
const cases = [
  ['Klimmzüge / Latzug', 'Rücken'],
  ['Kabelrudern V-Griff', 'Rücken'],
  ['Schrägbankdrücken KH', 'Brust'],
  ['Brust Dips', 'Brust'],
  ['Trizeps Kickbacks', 'Trizeps'],
  ['Trizepsstrecken über Kopf (Kabel)', 'Trizeps'],
  ['Langhantel Curl', 'Bizeps'],
  ['Hammer Curls KH', 'Bizeps'],
  ['Leg Curl (sitzend)', 'Beinbeuger'],
  ['Beinbeuger Maschine (Leg Curl)', 'Beinbeuger'],
  ['Nordic Curl', 'Beinbeuger'],
  ['Romanian Deadlift (RDL)', 'Beinbeuger'],
  ['Kreuzheben', 'Beinbeuger'],
  ['Kniebeugen', 'Quadrizeps'],
  ['Beinpresse', 'Quadrizeps'],
  ['Beinstrecker', 'Quadrizeps'],
  ['Bulgarian Split Squat', 'Quadrizeps'],
  ['Hip Thrust (Langhantel)', 'Gesäß'],
  ['Abduktor Maschine', 'Gesäß'],
  ['Wadenheben stehend', 'Waden'],
  ['Seitheben KH', 'Schultern'],
  ['Face Pulls (Seilzug)', 'Schultern'],
  ['Plank', 'Bauch'],
  ['Beinheben hängend', 'Bauch'],
];
for (const [name, expected] of cases) {
  t(`${name} -> ${expected}`, () => assert.equal(inferMuscle(name), expected));
}
t('legacy explicit Beine maps to Quadrizeps or Beinbeuger', () => {
  assert.equal(muscleOf({ name: 'Beinpresse', muscle: 'Beine' }), 'Quadrizeps');
  assert.equal(muscleOf({ name: 'Romanian Deadlift', muscle: 'Beine' }), 'Beinbeuger');
});
t('synergists returned for compound lifts', () => {
  assert.ok(secondaryMusclesOf({ name: 'Schrägbankdrücken KH' }).includes('Trizeps'));
  assert.ok(secondaryMusclesOf({ name: 'Klimmzüge / Latzug' }).includes('Bizeps'));
  assert.ok(secondaryMusclesOf({ name: 'Romanian Deadlift (RDL)' }).includes('Gesäß'));
});

console.log('\n## exercise library, warm-up, plates, RIR auto-reg & shopping list');
t('exercise library has >= 50 curated exercises & returns same-muscle swaps', () => {
  assert.ok(EXERCISE_LIBRARY.length >= 50, `only ${EXERCISE_LIBRARY.length}`);
  const swaps = alternativesFor({ name: 'Bankdrücken (Langhantel)' }, 'Brust');
  assert.ok(swaps.length >= 3);
  assert.ok(swaps.every(s => s.muscle === 'Brust' && s.name !== 'Bankdrücken (Langhantel)'));
  assert.equal(isBarbellExercise({ name: 'Bankdrücken (Langhantel)' }), true);
  assert.equal(isBarbellExercise({ name: 'Seitheben KH' }), false);
});
t('warmupSetsFor generates ramp-up sets rounded to 2.5 kg', () => {
  const wu = warmupSetsFor(80, 2.5);
  assert.equal(wu.length, 3);
  assert.equal(wu[0].kg, 40);
  assert.equal(wu[1].kg, 55);
  assert.equal(wu[2].kg, 67.5);
  assert.equal(warmupSetsFor(15).length, 0);
});
t('platesPerSide breaks down 82.5 kg on 20 kg bar accurately', () => {
  const p = platesPerSide(82.5, 20);
  assert.deepEqual(p.perSide, [25, 5, 1.25]);
  assert.equal(p.remainder, 0);
  assert.equal(platesPerSide(15, 20), null);
});
t('RIR-aware progression jumps double step on RIR >= 3 and consolidates on RIR 0', () => {
  const ex = { id: 'e1', name: 'Bankdrücken', reps: '8–10', stepKg: 2.5 };
  const easyLogs = { d1: { e1: { history: [{ date: '2026-07-10', sets: [{ kg: 60, reps: 10, rir: 3 }, { kg: 60, reps: 10, rir: 3 }] }] } } };
  const hardLogs = { d1: { e1: { history: [{ date: '2026-07-10', sets: [{ kg: 60, reps: 8, rir: 0 }, { kg: 60, reps: 8, rir: 0 }] }] } } };
  const easy = progressionTarget(easyLogs, 'd1', ex, '2026-07-15');
  assert.equal(easy.kg, 65);
  assert.equal(easy.reps, 8);
  const hard = progressionTarget(hardLogs, 'd1', ex, '2026-07-15');
  assert.equal(hard.kg, 60);
  assert.equal(hard.reps, 8);
  assert.ok(hard.note.includes('Konsolidieren'));
});
t('aggregateShoppingList combines repeated ingredients across days', () => {
  const list = aggregateShoppingList([
    { ing: ['250 g Skyr', '80 g Haferflocken'] },
    { ing: ['250 g Skyr', '2 Eier'] },
  ], 2);
  assert.ok(list.some(i => i.text.includes('1 kg Skyr')), JSON.stringify(list));
  assert.ok(list.some(i => i.text.includes('4 Eier')), JSON.stringify(list));
});

console.log('\n## canonical cross-day history, weekly review, calorieCheck, waist & backup');
t('buildAnalytics merges same-named exercises across different plan days', () => {
  const plan = [
    { id: 'd1', name: 'OK A', color: '#34D399', exercises: [{ id: 'a1', name: 'Seitheben KH', sets: '3', reps: '12–15' }] },
    { id: 'd2', name: 'OK B', color: '#60A5FA', exercises: [{ id: 'b1', name: 'Seitheben KH', sets: '3', reps: '12–15' }] },
  ];
  const a = buildAnalytics({
    plan,
    today: '2026-07-20',
    setLogs: [
      { day_id: 'd1', exercise_id: 'a1', date: '2026-07-06', kg: 10, reps: 12, set_type: 'working' },
      { day_id: 'd2', exercise_id: 'b1', date: '2026-07-13', kg: 12, reps: 12, set_type: 'working' },
    ],
    weights: [
      { date: '2026-06-20', kg: 95.0 },
      { date: '2026-06-27', kg: 94.5 },
      { date: '2026-07-04', kg: 94.0 },
      { date: '2026-07-18', kg: 93.0 },
    ],
    measurements: [
      { date: '2026-06-20', waist_cm: 98.0 },
      { date: '2026-07-18', waist_cm: 95.5 },
    ],
    goalWeight: 86,
    macros: { kcal: 2100, prot: 195, carb: 220, fat: 60 },
    week: UPPER_LOWER_WEEK,
  });
  assert.equal(a.exercises.length, 1, 'should merge into 1 canonical exercise');
  assert.equal(a.exercises[0].sessions.length, 2);
  assert.equal(a.waist.current, 95.5);
  assert.equal(a.waist.delta, -2.5);
  assert.ok(a.weeklyReview && typeof a.weeklyReview.note === 'string');
  assert.ok(a.calorieCheck && a.calorieCheck.status === 'on_track', JSON.stringify(a.calorieCheck));
});
t('parseBackup preserves measurements and nutritionLogs', () => {
  const parsed = parseBackup({
    version: 'training-app-v1',
    logs: [],
    measurements: [{ date: '2026-07-18', waist_cm: 94.5 }, { date: '2026-07-19', waist_cm: 999 }],
    nutritionLogs: [{ date: '2026-07-18', meal_key: 'breakfast', label: 'Skyr', kcal: 420, prot: 40, carb: 45, fat: 8, ts: 1000 }],
  });
  assert.equal(parsed.measurements.length, 1);
  assert.equal(parsed.measurements[0].waist_cm, 94.5);
  assert.equal(parsed.nutritionLogs.length, 1);
  assert.equal(parsed.nutritionLogs[0].prot, 40);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
