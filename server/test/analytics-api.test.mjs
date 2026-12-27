/* Integration test for the analytics endpoints (works with AUTH=0 and AUTH=1). */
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

const created = await createThrowaway(admin, 'Analytics Test', auth.authDisabled);
const user = created.user;
session = created.session;
console.log(`\n# throwaway profile id=${user.id}\n`);

try {
  /* Shape 12 weeks of history on the new balanced Upper/Lower plan (okA):
     - oka1 (Schrägbankdrücken KH): 50 -> 72 kg  => rising loaded lift
     - oka3 (Kabelrudern V-Griff) : flat at 60kg => stalled/plateau
     - oka6 (Hammer Curls KH)     : 20 -> 14 kg  => falling
     - ukb6 (Plank, time_sec)     : 40 -> 62 s   => rising timed exercise */
  const weeks = 12;
  for (let w = 0; w < weeks; w++) {
    const date = daysAgo((weeks - 1 - w) * 7);
    const post = (dayId, exerciseId, kg, reps, sets = 3) => Promise.all(
      Array.from({ length: sets }, () =>
        call('POST', `/users/${user.id}/logs`, { dayId, exerciseId, kg, reps, date })),
    );
    await post('okA', 'oka1', 50 + w * 2, 10, 3);
    await post('okA', 'oka3', 60, 10, 3);
    await post('okA', 'oka6', 20 - Math.floor(w / 2), 10, 3);
    await post('ukB', 'ukb6', 0, 40 + w * 2, 2);
  }
  await call('POST', `/users/${user.id}/weights`, { kg: 80 });

  const a = (await call('GET', `/users/${user.id}/analytics?weeks=12`)).json;
  const byId = Object.fromEntries(a.exercises.map(e => [e.exerciseId, e]));

  console.log('## totals');
  t('counts every working set', a.totals.sets === weeks * (3 + 3 + 3 + 2), `got ${a.totals.sets}`);
  t('counts training days', a.totals.trainingDays === weeks, `got ${a.totals.trainingDays}`);
  t('tonnage is positive', a.totals.tonnage > 0);
  t('tracks 4 exercises', a.totals.trackedExercises === 4);

  console.log('## rising loaded lift (Schrägbankdrücken 50 -> 72kg)');
  const press = byId.oka1;
  t('classified as loaded', press.kind === 'loaded');
  t('status is steigend', press.status === 'steigend', press.status);
  t('delta > 20', press.delta > 20, `got ${press.delta}`);
  t('not flagged as plateau', press.plateau === false);

  console.log('## timed lift (Plank 40 -> 62s)');
  const plank = byId.ukb6;
  t('classified as timed', plank.kind === 'timed', plank.kind);
  t('unit is Sek.', plank.unit === 'Sek.', plank.unit);
  t('status is steigend', plank.status === 'steigend', plank.status);

  console.log('## plateau & regression');
  const row = byId.oka3;
  t('flat Kabelrudern is stabil & plateau', row.status === 'stabil' && row.plateau === true);
  const ham = byId.oka6;
  t('falling Hammer Curls flagged fallend', ham.status === 'fallend' && ham.delta < 0);

  console.log('## strength index, muscles, load & workouts');
  t('index computed over 4 exercises', a.index.exercises === 4);
  t('index above 100', a.index.current > 100);
  t('real PRs recorded', a.prCount >= 10, `got ${a.prCount}`);
  t('Brust & Rücken in muscles', !!a.muscles.find(m => m.muscle === 'Brust') && !!a.muscles.find(m => m.muscle === 'Rücken'));
  t('0-set major muscle (Quadrizeps) surfaced as fehlt', a.muscles.some(m => m.muscle === 'Quadrizeps' && m.status === 'fehlt'));
  t('ACWR computed & not high on steady training', a.load.ratio !== null && a.load.status !== 'hoch', JSON.stringify(a.load));
  t('relative strength uses bodyweight', a.bodyweight.current === 80 && a.bodyweight.relative.length > 0);

  const w = (await call('GET', `/users/${user.id}/workouts?limit=60`)).json;
  t('workouts list returns entries with set ids', w.total > 0 && w.workouts[0].exercises[0].sets.every(s => s.id > 0));

  const foreignStatus = (await call('GET', '/users/999999/analytics')).status;
  t('unknown profile refused (403/404)', foreignStatus === (auth.authDisabled ? 404 : 403), `got ${foreignStatus}`);
} finally {
  const del = await call('DELETE', `/users/${user.id}`);
  console.log(`\n# cleanup: deleted throwaway profile (${del.status})`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
