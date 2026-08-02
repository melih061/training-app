/* API regression suite. Run the server first, then: npm run test -w server
   Creates its own throwaway profile and deletes it at the end, so the real
   profiles (and their logs) are never touched. */
import { createThrowaway, signInFromEnv, skip } from './helpers.mjs';

let pass = 0, fail = 0;

const auth = await signInFromEnv();
if (auth.skip) skip(auth.skip);
const admin = auth.session;

/* All requests below run as the throwaway profile itself. */
let session;
const call = (method, path, body) => session.call(method, path, body);

function check(label, cond, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label} ${detail}`); }
}

const created = await createThrowaway(admin, 'E2E Test');
const user = created.user;
session = created.session;
console.log(`\n# throwaway profile id=${user.id}\n`);

try {
  console.log('## plan');
  const state0 = (await call('GET', `/users/${user.id}/state`)).json;
  check('bootstrap returns 4 plan days', state0.plan.length === 4);
  check('bootstrap returns 7 week entries', state0.week.length === 7);

  const days = structuredClone(state0.plan);
  days[0].exercises[0].name = 'Umbenannt';
  days[0].exercises.push({ id: 'neu1', name: 'Neue Übung', sets: '4', reps: '10–12', tip: 'Test' });
  const saved = await call('PUT', `/users/${user.id}/plan`, { days });
  check('plan save accepted', saved.status === 200, JSON.stringify(saved.json).slice(0, 120));
  check('rename persisted', saved.json.plan[0].exercises[0].name === 'Umbenannt');
  check('added exercise persisted', saved.json.plan[0].exercises.at(-1).id === 'neu1');
  check('day.sets recomputed server-side', saved.json.plan[0].sets === 26,
    `got ${saved.json.plan[0].sets}`);

  console.log('## week');
  const week = [0, 1, 2, 3, 4, 5, 6].map(dow => ({ dow, id: dow === 0 ? 'rest' : 'pullA' }));
  const w = await call('PUT', `/users/${user.id}/week`, { week });
  check('valid week accepted', w.status === 200);
  check('week still exactly 7 rows', w.json.week.length === 7, `got ${w.json.week?.length}`);
  const dup = await call('PUT', `/users/${user.id}/week`, {
    week: [...Array(7)].map(() => ({ dow: 1, id: 'pullA' })),
  });
  check('duplicate weekday rejected', dup.status === 400, JSON.stringify(dup.json));
  const unknown = await call('PUT', `/users/${user.id}/week`, {
    week: [0, 1, 2, 3, 4, 5, 6].map(dow => ({ dow, id: 'nichtDa' })),
  });
  check('unknown day id rejected', unknown.status === 400);

  console.log('## logs');
  const l1 = await call('POST', `/users/${user.id}/logs`, { dayId: 'pullA', exerciseId: 'neu1', kg: 60, reps: 10 });
  check('log accepted', l1.status === 201, JSON.stringify(l1.json));
  check('streak counts today', l1.json.streak.count === 1);
  const back = await call('POST', `/users/${user.id}/logs`, {
    dayId: 'pullA', exerciseId: 'neu1', kg: 55, reps: 8, date: '2026-07-30',
  });
  check('backdated log accepted', back.status === 201, JSON.stringify(back.json));
  const future = await call('POST', `/users/${user.id}/logs`, {
    dayId: 'pullA', exerciseId: 'neu1', kg: 55, reps: 8, date: '2030-01-01',
  });
  check('future log rejected', future.status === 400);
  const empty = await call('POST', `/users/${user.id}/logs`, { dayId: 'pullA', exerciseId: 'neu1', kg: 0, reps: 0 });
  check('empty set rejected', empty.status === 400);

  console.log('## sessions + weights + habits');
  const sess = await call('POST', `/users/${user.id}/sessions`, {
    dayId: 'pullA', sets: 3, planned: 26, completed: 3, volume: 1800, minutes: 45,
  });
  check('session accepted', sess.status === 201);
  const badSess = await call('POST', `/users/${user.id}/sessions`, { dayId: 'geist' });
  check('session with unknown day rejected', badSess.status === 400);
  check('weight accepted', (await call('POST', `/users/${user.id}/weights`, { kg: 88.4 })).status === 201);
  check('weight 500kg rejected', (await call('POST', `/users/${user.id}/weights`, { kg: 500 })).status === 400);
  check('habit accepted', (await call('PUT', `/users/${user.id}/habits/2026-08-01`, { key: 'water', value: true })).status === 200);
  check('unknown habit rejected', (await call('PUT', `/users/${user.id}/habits/2026-08-01`, { key: 'bogus', value: true })).status === 400);

  console.log('## stats');
  const stats = (await call('GET', `/users/${user.id}/stats?weeks=12`)).json;
  check('stats returns 12 weeks', stats.length === 12, `got ${stats.length}`);
  check('stats picks up volume', stats.some(s => s.volume > 0));
  check('stats?weeks=-5 falls back to 12', (await call('GET', `/users/${user.id}/stats?weeks=-5`)).json.length === 12);
  const cal = (await call('GET', `/users/${user.id}/calendar?month=2026-08`)).json;
  check('calendar has today', !!cal.days['2026-08-01']);

  console.log('## export → import round trip');
  const exported = (await call('GET', `/users/${user.id}/export`)).json;
  check('export carries logs', exported.logs.length === 2, `got ${exported.logs.length}`);
  // wipe, then restore from the backup
  await call('POST', `/users/${user.id}/import`, exported);
  const after = (await call('GET', `/users/${user.id}/state`)).json;
  check('import restored logs', Object.keys(after.logs.pullA || {}).length > 0);
  check('import restored plan edit', after.plan[0].exercises[0].name === 'Umbenannt');
  check('import restored weights', after.weights.length === 1);
  const badImport = await call('POST', `/users/${user.id}/import`, { version: 'nope' });
  check('unknown backup format rejected', badImport.status === 400);

  console.log('## profile');
  const prof = await call('PUT', `/users/${user.id}/profile`, {
    name: 'E2E Neu', startWeight: 90, goalWeight: 82, macros: { kcal: 2200, prot: 180, carb: 200, fat: 70 },
  });
  check('profile update accepted', prof.status === 200, JSON.stringify(prof.json));
  check('startWeight persisted', prof.json.startWeight === 90);
  check('macros persisted', prof.json.macros.prot === 180);
  check('clearing goalWeight works',
    (await call('PUT', `/users/${user.id}/profile`, { goalWeight: null })).json.goalWeight === null);
  check('bad macros rejected',
    (await call('PUT', `/users/${user.id}/profile`, { macros: { kcal: 1, prot: 1, carb: 1, fat: 1 } })).status === 400);

  console.log('## misc');
  check('unknown api path is 404 json', (await call('GET', '/gibtsnicht')).status === 404);
} finally {
  const del = await call('DELETE', `/users/${user.id}`);
  console.log(`\n# cleanup: deleted throwaway profile (${del.status})`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
