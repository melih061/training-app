/* Integration test for the analytics endpoints. Seeds a throwaway profile with
   12 weeks of realistic, deliberately-shaped training history, then asserts the
   analysis reads it back correctly. Deletes the profile at the end. */
import { createThrowaway, signInFromEnv, skip } from './helpers.mjs';

let pass = 0, fail = 0;

const auth = await signInFromEnv();
if (auth.skip) skip(auth.skip);
const admin = auth.session;

let session;
const call = (method, path, body) => session.call(method, path, body);
function t(label, cond, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label} ${detail}`); }
}
const iso = d => d.toLocaleDateString('sv-SE');
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

const created = await createThrowaway(admin, 'Analytics Test');
const user = created.user;
session = created.session;
console.log(`\n# throwaway profile id=${user.id}\n`);

try {
  /* Shape the data so each assertion has a known answer:
     - pa1 (Klimmzüge)  : bodyweight, reps 6 -> 12          => rising, kind bodyweight
     - pa2 (Lat Pulldown): 50kg -> 74kg                     => rising, 6 PRs
     - pa5 (Langhantel Curl): flat at 30kg for 12 weeks     => stalled/plateau
     - pa6 (Hammer Curl): 20kg -> 14kg                      => falling             */
  const weeks = 12;
  for (let w = 0; w < weeks; w++) {
    const date = daysAgo((weeks - 1 - w) * 7);
    const post = (exerciseId, kg, reps, sets = 3) => Promise.all(
      Array.from({ length: sets }, () =>
        call('POST', `/users/${user.id}/logs`, { dayId: 'pullA', exerciseId, kg, reps, date })),
    );
    await post('pa1', 0, 6 + Math.floor(w / 2), 3);
    await post('pa2', 50 + w * 2, 10, 3);
    await post('pa5', 30, 10, 3);
    await post('pa6', 20 - Math.floor(w / 2), 12, 3);
  }
  await call('POST', `/users/${user.id}/weights`, { kg: 80 });

  const a = (await call('GET', `/users/${user.id}/analytics?weeks=12`)).json;
  const byId = Object.fromEntries(a.exercises.map(e => [e.exerciseId, e]));

  console.log('## totals');
  t('counts every logged set', a.totals.sets === weeks * 4 * 3, `got ${a.totals.sets}`);
  t('counts training days', a.totals.trainingDays === weeks, `got ${a.totals.trainingDays}`);
  t('tonnage is positive', a.totals.tonnage > 0, `got ${a.totals.tonnage}`);
  t('tracks 4 exercises', a.totals.trackedExercises === 4, `got ${a.totals.trackedExercises}`);

  console.log('## rising loaded lift (Lat Pulldown 50 -> 72kg)');
  const lat = byId.pa2;
  t('classified as loaded', lat.kind === 'loaded', lat.kind);
  t('12 sessions measured', lat.measuredCount === 12, `got ${lat.measuredCount}`);
  t('status is steigend', lat.status === 'steigend', lat.status);
  t('positive delta', lat.delta > 20, `got ${lat.delta}`);
  t('slope ~2.7kg/week', Math.abs(lat.slopePerWeek - 2.7) < 0.4, `got ${lat.slopePerWeek}`);
  t('near-perfect linear fit', lat.r2 > 0.99, `got ${lat.r2}`);
  t('best equals last session', lat.best.value === lat.last.value);
  t('not flagged as plateau', lat.plateau === false);

  console.log('## bodyweight lift (Klimmzüge 6 -> 11 reps)');
  const pull = byId.pa1;
  t('classified as bodyweight', pull.kind === 'bodyweight', pull.kind);
  t('unit is Wdh', pull.unit === 'Wdh', pull.unit);
  t('status is steigend', pull.status === 'steigend', pull.status);
  t('delta is +5 reps', pull.delta === 5, `got ${pull.delta}`);
  t('no e1RM on bodyweight sessions', pull.sessions.every(s => s.e1rm === null));

  console.log('## plateau (Curl flat at 30kg)');
  const curl = byId.pa5;
  t('status is stabil', curl.status === 'stabil', curl.status);
  t('delta is zero', curl.delta === 0, `got ${curl.delta}`);
  t('flagged as plateau', curl.plateau === true, `weeksSinceBest ${curl.weeksSinceBest}`);
  t('appears in stalled highlights', a.highlights.stalled.some(e => e.exerciseId === 'pa5'));

  console.log('## regression (Hammer Curl 20 -> 15kg)');
  const ham = byId.pa6;
  t('status is fallend', ham.status === 'fallend', ham.status);
  t('negative delta', ham.delta < 0, `got ${ham.delta}`);
  t('appears in falling highlights', a.highlights.falling.some(e => e.exerciseId === 'pa6'));

  console.log('## strength index');
  t('index computed over 4 exercises', a.index.exercises === 4, `got ${a.index.exercises}`);
  t('index above 100 (net stronger)', a.index.current > 100, `got ${a.index.current}`);
  // 2 rising + 1 flat + 1 falling — the flat lift counts as neither
  t('2 improved, 1 declined, flat lift counted as neither',
    a.index.improved === 2 && a.index.declined === 1,
    `${a.index.improved}/${a.index.declined}`);

  console.log('## personal records');
  t('records PRs over time', a.prCount > 10, `got ${a.prCount}`);
  t('newest PR first', a.prs.length > 1 && a.prs[0].date >= a.prs[1].date);
  t('first PR of an exercise has no previous', a.prs.some(p => p.isFirst && p.previous === null));
  t('later PRs carry a delta', a.prs.some(p => !p.isFirst && p.delta > 0));

  console.log('## muscle volume');
  const back = a.muscles.find(m => m.muscle === 'Rücken');
  const bi = a.muscles.find(m => m.muscle === 'Bizeps');
  t('Klimmzüge + Lat Pulldown land in Rücken', !!back, JSON.stringify(a.muscles.map(m => m.muscle)));
  t('Rücken has 6 sets/week', back && Math.abs(back.weeklySets - 6) < 0.6, `got ${back?.weeklySets}`);
  t('Curls land in Bizeps', !!bi);
  t('under target flagged as wenig', back?.status === 'wenig', back?.status);

  console.log('## rep ranges');
  const hyper = a.repRanges.find(b => b.key === 'hypertrophy');
  t('all sets are hypertrophy range', hyper.pct === 100, `got ${hyper.pct}`);

  console.log('## training load');
  t('ACWR computed', a.load.ratio !== null, JSON.stringify(a.load));
  t('steady training is not flagged high', a.load.status !== 'hoch', a.load.status);

  console.log('## consistency');
  t('12 week buckets', a.consistency.length === 12, `got ${a.consistency.length}`);
  t('each active week has 1 training day',
    a.consistency.filter(w => w.trainingDays > 0).every(w => w.trainingDays === 1));

  console.log('## relative strength');
  t('relative strength uses bodyweight', a.bodyweight.current === 80, `got ${a.bodyweight.current}`);
  t('ratio computed for loaded lifts', a.bodyweight.relative.length > 0);

  console.log('## workouts feed');
  const w = (await call('GET', `/users/${user.id}/workouts?limit=60`)).json;
  t('one workout per training day', w.total === weeks, `got ${w.total}`);
  t('newest workout first', w.workouts[0].date > w.workouts[1].date);
  t('workout lists its exercises', w.workouts[0].exercises.length === 4, `got ${w.workouts[0].exercises.length}`);
  t('workout keeps every set', w.workouts[0].sets === 12, `got ${w.workouts[0].sets}`);
  t('sets carry kg and reps', w.workouts[0].exercises[0].sets.every(s => 'kg' in s && 'reps' in s));

  console.log('## edge cases');
  t('empty profile does not crash', await (async () => {
    const fresh = await createThrowaway(admin, 'Leer Test');
    const empty = await fresh.session.call('GET', `/users/${fresh.user.id}/analytics`);
    const ok = empty.status === 200 && empty.json.index.current === null && empty.json.exercises.length === 0;
    await fresh.session.call('DELETE', `/users/${fresh.user.id}`);
    return ok;
  })());
  // a profile that is not yours is refused before it is looked up, so an
  // unknown id is indistinguishable from someone else's — that is deliberate
  t('foreign/unknown profile is refused', (await call('GET', '/users/999999/analytics')).status === 403);
  t('weeks param is clamped', (await call('GET', `/users/${user.id}/analytics?weeks=-3`)).json.consistency.length === 12);
} finally {
  const del = await call('DELETE', `/users/${user.id}`);
  console.log(`\n# cleanup: deleted throwaway profile (${del.status})`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
