/* API regression suite. Works with both AUTH=0 and AUTH=1, uses dynamic dates,
   and cleans up its throwaway profile cleanly at the end. */
import { BASE, createThrowaway, signInFromEnv, skip } from './helpers.mjs';

let pass = 0, fail = 0;

const auth = await signInFromEnv();
if (auth.skip) skip(auth.skip);
const admin = auth.session;

let session;
const call = (method, path, body) => session.call(method, path, body);

function check(label, cond, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label} ${detail}`); }
}

const isoOf = d => d.toLocaleDateString('sv-SE');
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return isoOf(d); };
const today = daysAgo(0);
const twoDaysAgo = daysAgo(2);
const curMonth = today.slice(0, 7);

const created = await createThrowaway(admin, 'E2E Test', auth.authDisabled);
const user = created.user;
session = created.session;
console.log(`\n# throwaway profile id=${user.id}\n`);

try {
  console.log('## plan');
  const state0 = (await call('GET', `/users/${user.id}/state`)).json;
  check('bootstrap returns 4 plan days', state0.plan.length === 4);
  check('bootstrap returns 7 week entries', state0.week.length === 7);
  check('bootstrap returns canDelete=true', state0.canDelete === true);

  const day0Id = state0.plan[0].id;
  const origSets = state0.plan[0].sets;
  const days = structuredClone(state0.plan);
  days[0].exercises[0].name = 'Umbenannt';
  days[0].exercises[0].superset = 'A';
  days[0].exercises.push({ id: 'neu1', name: 'Neue Übung', sets: '4', reps: '10–12', superset: 'A', tip: 'Test' });
  const saved = await call('PUT', `/users/${user.id}/plan`, { days });
  check('plan save accepted', saved.status === 200, JSON.stringify(saved.json).slice(0, 120));
  check('rename persisted', saved.json.plan[0].exercises[0].name === 'Umbenannt');
  check('superset persisted', saved.json.plan[0].exercises[0].superset === 'A');
  check('added exercise persisted', saved.json.plan[0].exercises.at(-1).id === 'neu1');
  check('day.sets recomputed server-side', saved.json.plan[0].sets === origSets + 4,
    `got ${saved.json.plan[0].sets}`);

  console.log('## week');
  const week = [0, 1, 2, 3, 4, 5, 6].map(dow => ({ dow, id: dow === 0 ? 'rest' : day0Id }));
  const w = await call('PUT', `/users/${user.id}/week`, { week });
  check('valid week accepted', w.status === 200);
  check('week still exactly 7 rows', w.json.week.length === 7);
  const dup = await call('PUT', `/users/${user.id}/week`, {
    week: [...Array(7)].map(() => ({ dow: 1, id: day0Id })),
  });
  check('duplicate weekday rejected', dup.status === 400);
  const unknown = await call('PUT', `/users/${user.id}/week`, {
    week: [0, 1, 2, 3, 4, 5, 6].map(dow => ({ dow, id: 'nichtDa' })),
  });
  check('unknown day id rejected', unknown.status === 400);

  console.log('## logs (working, warmup, patch, delete)');
  const wu = await call('POST', `/users/${user.id}/logs`, {
    dayId: day0Id, exerciseId: 'neu1', kg: 30, reps: 10, setType: 'warmup',
  });
  check('warmup log accepted', wu.status === 201 && wu.json.sets[0].setType === 'warmup');
  const l1 = await call('POST', `/users/${user.id}/logs`, {
    dayId: day0Id, exerciseId: 'neu1', kg: 60, reps: 10, setType: 'working', rir: 2,
  });
  check('working log with RIR accepted', l1.status === 201 && l1.json.id > 0);
  check('streak counts today', l1.json.streak.count >= 1);

  const edited = await call('PATCH', `/users/${user.id}/logs/${l1.json.id}`, { kg: 62.5, reps: 9, rir: 1 });
  check('individual set PATCH works', edited.status === 200 && edited.json.sets.some(s => s.kg === 62.5 && s.rir === 1));

  const delWu = await call('DELETE', `/users/${user.id}/logs/${wu.json.id}`);
  check('individual set DELETE works', delWu.status === 200 && delWu.json.sets.length === 1);

  const back = await call('POST', `/users/${user.id}/logs`, {
    dayId: day0Id, exerciseId: 'neu1', kg: 55, reps: 8, date: twoDaysAgo,
  });
  check('backdated log accepted', back.status === 201);
  const future = await call('POST', `/users/${user.id}/logs`, {
    dayId: day0Id, exerciseId: 'neu1', kg: 55, reps: 8, date: '2030-01-01',
  });
  check('future log rejected', future.status === 400);
  const empty = await call('POST', `/users/${user.id}/logs`, { dayId: day0Id, exerciseId: 'neu1', kg: 0, reps: 0 });
  check('empty set rejected', empty.status === 400);

  console.log('## sessions + weights + habits');
  const sess = await call('POST', `/users/${user.id}/sessions`, {
    dayId: day0Id, date: today, sets: 3, planned: 16, completed: 3, volume: 1800, minutes: 45,
  });
  check('session accepted with explicit date', sess.status === 201);
  const cardio = await call('POST', `/users/${user.id}/sessions`, { dayId: 'cardio', date: today, minutes: 35 });
  check('cardio session accepted', cardio.status === 201);
  const badSess = await call('POST', `/users/${user.id}/sessions`, { dayId: 'geist' });
  check('session with unknown day rejected', badSess.status === 400);
  check('weight accepted', (await call('POST', `/users/${user.id}/weights`, { kg: 88.4 })).status === 201);
  check('weight 500kg rejected', (await call('POST', `/users/${user.id}/weights`, { kg: 500 })).status === 400);
  const meas = await call('POST', `/users/${user.id}/measurements`, { waistCm: 92.5 });
  check('waist measurement accepted', meas.status === 201 && meas.json[0].waistCm === 92.5);
  check('waist 300cm rejected', (await call('POST', `/users/${user.id}/measurements`, { waistCm: 300 })).status === 400);

  console.log('## nutrition logs + auto-protein habit');
  const nut1 = await call('POST', `/users/${user.id}/nutrition`, {
    mealKey: 'breakfast', label: 'Protein-Frühstück', kcal: 600, prot: 80, carb: 50, fat: 10,
  });
  check('nutrition log accepted', nut1.status === 201 && nut1.json.totals.prot === 80);
  const nut2 = await call('POST', `/users/${user.id}/nutrition`, {
    mealKey: 'dinner', label: 'Abendessen', kcal: 700, prot: 90, carb: 60, fat: 12,
  });
  check('nutrition log auto-checks protein habit >= 90%', nut2.status === 201 && nut2.json.proteinAutoChecked === true && nut2.json.habits.protein === true);
  const nutDel = await call('DELETE', `/users/${user.id}/nutrition/${nut1.json.entries[0].id}`);
  check('nutrition log DELETE works', nutDel.status === 200 && nutDel.json.entries.length === 1);

  check('habit accepted', (await call('PUT', `/users/${user.id}/habits/${today}`, { key: 'water', value: true })).status === 200);
  check('unknown habit rejected', (await call('PUT', `/users/${user.id}/habits/${today}`, { key: 'bogus', value: true })).status === 400);

  console.log('## stats & calendar');
  const stats = (await call('GET', `/users/${user.id}/stats?weeks=12`)).json;
  check('stats returns 12 weeks', stats.length === 12);
  check('stats picks up volume', stats.some(s => s.volume > 0));
  check('stats?weeks=-5 falls back to 12', (await call('GET', `/users/${user.id}/stats?weeks=-5`)).json.length === 12);
  const cal = (await call('GET', `/users/${user.id}/calendar?month=${curMonth}`)).json;
  check('calendar has today', !!cal.days[today]);

  console.log('## profile & unicode export → import round trip');
  const prof = await call('PUT', `/users/${user.id}/profile`, {
    name: `E2E Şölen ${Date.now().toString().slice(-4)}`,
    startWeight: 90, goalWeight: 82,
    macros: { kcal: 2200, prot: 180, carb: 200, fat: 70 },
    prefs: { diet: 'vegan', hideWeight: true, theme: 'light' },
  });
  check('profile update with Unicode & prefs (incl. theme) accepted', prof.status === 200 && prof.json.prefs.diet === 'vegan' && prof.json.prefs.theme === 'light', JSON.stringify(prof.json));
  check('clearing goalWeight works', (await call('PUT', `/users/${user.id}/profile`, { goalWeight: null })).json.goalWeight === null);
  check('null macros rejected', (await call('PUT', `/users/${user.id}/profile`, { macros: null })).status === 400);

  const exportedRes = await call('GET', `/users/${user.id}/export`);
  check('export succeeds for Unicode profile name (no 500)', exportedRes.status === 200);
  const exported = exportedRes.json;
  check('export carries logs, measurements & nutrition', exported.logs.length === 2 && exported.measurements.length === 1 && exported.nutritionLogs.length === 1);
  const csvRes = await fetch(`${BASE}/users/${user.id}/export.csv`, {
    headers: session.cookie ? { cookie: session.cookie } : {},
  });
  const csvText = await csvRes.text();
  check('CSV export returns header & data rows', csvRes.status === 200 && csvText.includes('Datum,Tag,Übung') && csvText.includes('Neue Übung'));
  await call('POST', `/users/${user.id}/import`, exported);
  const after = (await call('GET', `/users/${user.id}/state`)).json;
  check('import restored logs', Object.keys(after.logs[day0Id] || {}).length > 0);
  check('import restored plan edit', after.plan[0].exercises[0].name === 'Umbenannt');
  check('import restored weights & measurements & nutrition', after.weights.length === 1 && after.measurements.length === 1 && after.nutritionToday.length === 1);
  check('unknown backup format rejected', (await call('POST', `/users/${user.id}/import`, { version: 'nope' })).status === 400);

  console.log('## template & misc');
  const tpl = await call('POST', `/users/${user.id}/plan/template`, { template: 'fullBody' });
  check('plan template switch works', tpl.status === 200 && tpl.json.plan.length === 3);
  check('unknown api path is 404 json', (await call('GET', '/gibtsnicht')).status === 404);
} finally {
  const del = await call('DELETE', `/users/${user.id}`);
  console.log(`\n# cleanup: deleted throwaway profile (${del.status})`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
