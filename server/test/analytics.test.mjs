/* Unit tests for the analytics maths. Run: node server/test/analytics.test.mjs
   No server needed — these are pure functions. */
import assert from 'node:assert/strict';
import {
  acuteChronicRatio, epley1RM, groupExerciseSessions, isE1RMReliable, linreg,
  personalRecords, repRangeSplit, strengthIndex, summariseExercise,
} from '../../shared/analytics.js';
import { inferMuscle, muscleOf } from '../../shared/muscles.js';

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
t('high reps flagged unreliable', () => {
  assert.equal(isE1RMReliable(40, 15), true);
  assert.equal(isE1RMReliable(40, 16), false);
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
t('identical x values have no slope', () => {
  assert.equal(linreg([{ x: 3, y: 1 }, { x: 3, y: 9 }]), null);
});
t('noisy data lowers r2', () => {
  const fit = linreg([{ x: 0, y: 10 }, { x: 1, y: 30 }, { x: 2, y: 12 }, { x: 3, y: 28 }]);
  assert.ok(fit.r2 < 0.5, `r2 was ${fit.r2}`);
});

console.log('\n## session grouping');
const rows = [
  { date: '2026-07-06', kg: 60, reps: 8 },
  { date: '2026-07-06', kg: 60, reps: 7 },
  { date: '2026-07-13', kg: 65, reps: 8 },
  { date: '2026-07-20', kg: 70, reps: 8 },
];
t('groups by day and sorts ascending', () => {
  const s = groupExerciseSessions(rows);
  assert.equal(s.length, 3);
  assert.equal(s[0].date, '2026-07-06');
  assert.equal(s[0].setCount, 2);
});
t('volume is weight x reps summed', () => {
  const s = groupExerciseSessions(rows);
  assert.equal(s[0].volume, 60 * 8 + 60 * 7);
});
t('best set of a day drives e1RM', () => {
  const s = groupExerciseSessions(rows);
  near(s[0].e1rm, epley1RM(60, 8));
  assert.deepEqual(s[0].bestSet, { kg: 60, reps: 8 });
});
t('unordered input still sorts correctly', () => {
  const s = groupExerciseSessions([...rows].reverse());
  assert.deepEqual(s.map(x => x.date), ['2026-07-06', '2026-07-13', '2026-07-20']);
});

console.log('\n## exercise summary');
t('reports gain and a positive weekly slope', () => {
  const s = summariseExercise(groupExerciseSessions(rows));
  assert.equal(s.kind, 'loaded');
  assert.equal(s.unit, 'kg');
  assert.ok(s.delta > 0, `delta ${s.delta}`);
  assert.ok(s.slopePerWeek > 0, `slope ${s.slopePerWeek}`);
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
t('a declining lift is reported as falling', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 80, reps: 8 },
    { date: '2026-07-13', kg: 75, reps: 8 },
    { date: '2026-07-20', kg: 70, reps: 8 },
  ]));
  assert.equal(s.status, 'fallend');
  assert.ok(s.delta < 0);
});
t('unchanged load is stable, not rising', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 80, reps: 8 },
    { date: '2026-07-13', kg: 80, reps: 8 },
    { date: '2026-07-20', kg: 80, reps: 8 },
  ]));
  assert.equal(s.status, 'stabil');
  assert.equal(s.delta, 0);
});
t('one session is not enough to claim a trend', () => {
  const s = summariseExercise(groupExerciseSessions([{ date: '2026-07-06', kg: 80, reps: 8 }]));
  assert.equal(s.status, 'zu wenig daten');
  assert.equal(s.measuredCount, 1);
});
t('a loaded lift trained only in very high reps is not called bodyweight', () => {
  // 343kg x 34 gives no trustworthy 1RM, but it is obviously a loaded lift
  const s = summariseExercise(groupExerciseSessions([{ date: '2026-07-22', kg: 343, reps: 34 }]));
  assert.equal(s.kind, 'loaded');
  assert.equal(s.metricKind, 'topWeight');
  assert.equal(s.unit, 'kg');
  assert.equal(s.last.value, 343);
});
t('high-rep loaded lift still trends on top weight', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 20, reps: 25 },
    { date: '2026-07-13', kg: 25, reps: 25 },
    { date: '2026-07-20', kg: 30, reps: 25 },
  ]));
  assert.equal(s.metricKind, 'topWeight');
  assert.equal(s.delta, 10);
  assert.equal(s.status, 'steigend');
});
t('mixed reps prefer e1RM over top weight', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-07-06', kg: 100, reps: 25 },
    { date: '2026-07-06', kg: 90, reps: 8 },
  ]));
  assert.equal(s.metricKind, 'e1rm');
});
t('time-only work (0kg, 0 reps) degrades safely', () => {
  const s = summariseExercise(groupExerciseSessions([{ date: '2026-07-06', kg: 0, reps: 0 }]));
  assert.equal(s.kind, 'empty');
  assert.equal(s.best, null);
});
t('long stall since best flags a plateau', () => {
  const s = summariseExercise(groupExerciseSessions([
    { date: '2026-05-01', kg: 100, reps: 5 },
    { date: '2026-05-15', kg: 100, reps: 5 },
    { date: '2026-06-15', kg: 100, reps: 5 },
    { date: '2026-07-20', kg: 100, reps: 5 },
  ]));
  assert.equal(s.plateau, true, `weeksSinceBest ${s.weeksSinceBest}`);
});

console.log('\n## strength index');
t('index is percent of starting strength', () => {
  const idx = strengthIndex([
    { measuredCount: 3, first: { value: 100 }, last: { value: 110 }, delta: 10 },
    { measuredCount: 3, first: { value: 50 }, last: { value: 55 }, delta: 5 },
  ]);
  near(idx.current, 110);
  assert.equal(idx.improved, 2);
});
t('single-session exercises are excluded', () => {
  const idx = strengthIndex([{ measuredCount: 1, first: { value: 100 }, last: { value: 100 }, delta: 0 }]);
  assert.equal(idx.current, null);
  assert.equal(idx.exercises, 0);
});

console.log('\n## personal records');
t('records every new best in order, not just the last', () => {
  const prs = personalRecords({ exerciseId: 'a', name: 'Test' }, groupExerciseSessions(rows));
  assert.equal(prs.length, 3);
  assert.equal(prs[0].isFirst, true);
  assert.equal(prs[0].previous, null);
  assert.ok(prs[2].delta > 0);
});
t('a weaker session does not create a PR', () => {
  const prs = personalRecords({ exerciseId: 'a', name: 'Test' }, groupExerciseSessions([
    { date: '2026-07-06', kg: 100, reps: 5 },
    { date: '2026-07-13', kg: 90, reps: 5 },
  ]));
  assert.equal(prs.length, 1);
});

console.log('\n## training load (ACWR)');
t('steady load lands in the optimal band', () => {
  const daily = {};
  for (let i = 0; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 1000;
  const l = acuteChronicRatio(daily, '2026-07-28');
  near(l.ratio, 1, 0.02);
  assert.equal(l.status, 'optimal');
});
t('a sudden spike is flagged high', () => {
  const daily = {};
  for (let i = 0; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 100;
  for (let i = 21; i < 28; i++) daily[`2026-07-${String(i + 1).padStart(2, '0')}`] = 1000;
  const l = acuteChronicRatio(daily, '2026-07-28');
  assert.ok(l.ratio > 1.5, `ratio ${l.ratio}`);
  assert.equal(l.status, 'hoch');
});
t('no history yields no ratio instead of dividing by zero', () => {
  const l = acuteChronicRatio({}, '2026-07-28');
  assert.equal(l.ratio, null);
  assert.equal(l.status, 'keine daten');
});

console.log('\n## rep ranges');
t('splits sets into the three bands', () => {
  const split = repRangeSplit([
    { reps: 3 }, { reps: 8 }, { reps: 10 }, { reps: 20 },
  ]);
  assert.equal(split[0].sets, 1);
  assert.equal(split[1].sets, 2);
  assert.equal(split[2].sets, 1);
  assert.equal(split[1].pct, 50);
});
t('zero-rep sets are ignored', () => {
  assert.equal(repRangeSplit([{ reps: 0 }]).reduce((a, b) => a + b.sets, 0), 0);
});

console.log('\n## muscle mapping');
const cases = [
  ['Klimmzüge / Latzug', 'Rücken'],
  ['Lat Pulldown', 'Rücken'],
  ['T-Bar Rudern', 'Rücken'],
  ['Sitzende Rudermaschine', 'Rücken'],
  ['Maschinen Rudern', 'Rücken'],
  ['Kabelrudern V-Griff', 'Rücken'],
  ['Einarmiges KH Rudern', 'Rücken'],
  ['Dumbbell Row (Nebenbei)', 'Rücken'],
  ['Klimmzüge Untergriff', 'Rücken'],
  ['Hip Abduction (Maschine)', 'Gesäß'],
  ['Glute Kickback (Maschine)', 'Gesäß'],
  ['Crunch mit Rotation', 'Bauch'],
  ['Bicycle Crunches', 'Bauch'],
  ['Trizeps Pushdown (Nebenbei)', 'Trizeps'],
  ['Schulterdrücken (Nebenbei)', 'Schultern'],
  ['Butterfly (Brust, Nebenbei)', 'Brust'],
  ['Lat Pulldown (Nebenbei)', 'Rücken'],
  ['Straight Arm Kabelzug', 'Rücken'],
  ['Schrägbank KH Drücken', 'Brust'],
  ['Flachbank KH Drücken', 'Brust'],
  ['Schrägbankdrücken', 'Brust'],
  ['Beindrücken', 'Beine'],
  ['Rückenstrecker', 'Rücken'],
  ['Butterfly / Pec Deck', 'Brust'],
  ['Kabelzug Crossover', 'Brust'],
  ['Schulterdrücken KH', 'Schultern'],
  ['Seitheben Maschine', 'Schultern'],
  ['Arnold Press', 'Schultern'],
  ['Face Pulls', 'Schultern'],
  ['Langhantel Curl', 'Bizeps'],
  ['Hammer Curl', 'Bizeps'],
  ['Preacher Curl EZ', 'Bizeps'],
  ['Trizeps Seilzug Pushdown', 'Trizeps'],
  ['Skull Crushers EZ', 'Trizeps'],
  ['Close Grip Bench Press', 'Trizeps'],
  ['Trizeps Dips (Bank)', 'Trizeps'],
  ['Trizeps Überzüge KH', 'Trizeps'],
  ['Hip Thrust (Barbell)', 'Gesäß'],
  ['Glute Bridge (Boden)', 'Gesäß'],
  ['Cable Kickback', 'Gesäß'],
  ['Abduktor Maschine', 'Gesäß'],
  ['Donkey Kicks (Kabelzug)', 'Gesäß'],
  ['Step-Ups', 'Gesäß'],
  ['Sumo Kniebeugen', 'Beine'],
  ['Beinpresse', 'Beine'],
  ['Bulgarian Split Squat', 'Beine'],
  ['Ausfallschritte', 'Beine'],
  ['Romanian Deadlift', 'Beine'],
  ['Crunches (kontrolliert)', 'Bauch'],
  ['Beinheberungen (hängend)', 'Bauch'],
  ['Plank', 'Bauch'],
  ['Side Plank', 'Bauch'],
  ['Russian Twist', 'Bauch'],
  ['Ab Wheel Rollout', 'Bauch'],
  ['Mountain Climbers', 'Bauch'],
];
for (const [name, expected] of cases) {
  t(`${name} -> ${expected}`, () => assert.equal(inferMuscle(name), expected));
}
t('unknown exercise falls back to Sonstige', () => assert.equal(inferMuscle('Zauberübung'), 'Sonstige'));
t('explicit muscle overrides the guess', () => {
  assert.equal(muscleOf({ name: 'Klimmzüge', muscle: 'Bizeps' }), 'Bizeps');
});
t('invalid explicit muscle falls back to inference', () => {
  assert.equal(muscleOf({ name: 'Klimmzüge', muscle: 'Quatsch' }), 'Rücken');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
