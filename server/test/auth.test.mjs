/* Authentication and authorisation tests.
 *
 * The important ones are the isolation checks: a valid session for one profile
 * must not reach another profile's data. Authentication without that is just a
 * doorbell. Uses two throwaway profiles and deletes them at the end. */
const B = process.env.API_URL || 'http://localhost:3001/api';
let pass = 0, fail = 0;

function t(label, cond, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label} ${detail}`); }
}

/* minimal cookie jar so sessions behave like a browser's */
function jar() {
  let cookie = '';
  let rawSetCookie = '';
  return {
    get header() { return cookie; },
    get raw() { return rawSetCookie; },
    async call(method, path, body) {
      const res = await fetch(B + path, {
        method,
        headers: {
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) { rawSetCookie = set; cookie = set.split(';')[0]; }
      let json = null;
      try { json = await res.json(); } catch { /* no body */ }
      return { status: res.status, json };
    },
  };
}

const admin = jar();
const PW_A = 'test-passwort-aaa';
const PW_B = 'test-passwort-bbb';

/* Sign in as an existing profile to be allowed to create the test accounts.
   Requires the deployment to already have passwords set. */
const boot = await fetch(B + '/auth/me').then(r => r.json());
if (boot.setupRequired) {
  console.log('\n  Übersprungen: Einrichtung noch offen (noch kein Passwort gesetzt).');
  console.log('  Zum Testen zuerst Passwörter über die Einrichtungsseite vergeben.\n');
  process.exit(0);
}
const seedName = process.env.TEST_LOGIN_NAME;
const seedPw = process.env.TEST_LOGIN_PASSWORD;
if (!seedName || !seedPw) {
  console.log('\n  Übersprungen: TEST_LOGIN_NAME und TEST_LOGIN_PASSWORD setzen, z. B.');
  console.log('  TEST_LOGIN_NAME="Profil 1" TEST_LOGIN_PASSWORD=… npm run test:auth -w server\n');
  process.exit(0);
}

const signIn = await admin.call('POST', '/auth/login', { name: seedName, password: seedPw });
if (signIn.status !== 200) {
  console.log(`\n  Übersprungen: Anmeldung als "${seedName}" fehlgeschlagen (${signIn.json?.error}).\n`);
  process.exit(0);
}

const nameA = `AuthTest A ${Date.now()}`;
const nameB = `AuthTest B ${Date.now()}`;
const userA = (await admin.call('POST', '/users', { name: nameA, password: PW_A })).json;
const userB = (await admin.call('POST', '/users', { name: nameB, password: PW_B })).json;
console.log(`\n# throwaway profiles ${userA.id} / ${userB.id}\n`);

try {
  console.log('## unauthenticated access is refused');
  const anon = jar();
  t('state requires a session', (await anon.call('GET', `/users/${userA.id}/state`)).status === 401);
  t('analytics requires a session', (await anon.call('GET', `/users/${userA.id}/analytics`)).status === 401);
  t('user list requires a session', (await anon.call('GET', '/users')).status === 401);
  t('logging a set requires a session',
    (await anon.call('POST', `/users/${userA.id}/logs`, { dayId: 'pullA', exerciseId: 'pa1', kg: 50, reps: 5 })).status === 401);
  t('export requires a session', (await anon.call('GET', `/users/${userA.id}/export`)).status === 401);

  console.log('## login');
  t('wrong password is refused', (await jar().call('POST', '/auth/login', { name: nameA, password: 'falsch123' })).status === 401);
  t('unknown name is refused', (await jar().call('POST', '/auth/login', { name: 'Gibtsnicht', password: PW_A })).status === 401);
  const wrongPw = await jar().call('POST', '/auth/login', { name: nameA, password: 'falsch123' });
  const noSuch = await jar().call('POST', '/auth/login', { name: 'Gibtsnicht', password: PW_A });
  t('both failures give the same message (no account enumeration)',
    wrongPw.json.error === noSuch.json.error, `${wrongPw.json.error} vs ${noSuch.json.error}`);

  const a = jar();
  const loginA = await a.call('POST', '/auth/login', { name: nameA, password: PW_A });
  t('correct password signs in', loginA.status === 200 && loginA.json.user.id === userA.id);
  t('session cookie is httpOnly', /httponly/i.test(a.raw), a.raw);
  t('session cookie is SameSite=Lax', /samesite=lax/i.test(a.raw), a.raw);
  t('name match is case-insensitive',
    (await jar().call('POST', '/auth/login', { name: nameA.toLowerCase(), password: PW_A })).status === 200);
  t('signed-in session is recognised', (await a.call('GET', '/auth/me')).json.user.id === userA.id);

  console.log('## profile isolation — the part that matters');
  t('A cannot read B state', (await a.call('GET', `/users/${userB.id}/state`)).status === 403);
  t('A cannot read B analytics', (await a.call('GET', `/users/${userB.id}/analytics`)).status === 403);
  t('A cannot read B workouts', (await a.call('GET', `/users/${userB.id}/workouts`)).status === 403);
  t('A cannot export B', (await a.call('GET', `/users/${userB.id}/export`)).status === 403);
  t('A cannot write a set for B',
    (await a.call('POST', `/users/${userB.id}/logs`, { dayId: 'pullA', exerciseId: 'pa1', kg: 50, reps: 5 })).status === 403);
  t('A cannot overwrite B plan',
    (await a.call('PUT', `/users/${userB.id}/plan`, { days: [] })).status === 403);
  t('A cannot edit B profile',
    (await a.call('PUT', `/users/${userB.id}/profile`, { name: 'Gekapert' })).status === 403);
  t('A cannot delete B', (await a.call('DELETE', `/users/${userB.id}`)).status === 403);
  t('A cannot import into B', (await a.call('POST', `/users/${userB.id}/import`, { version: 'training-app-v1' })).status === 403);
  const list = (await a.call('GET', '/users')).json;
  t('list contains exactly one profile', Array.isArray(list) && list.length === 1 && list[0].id === userA.id,
    JSON.stringify(list?.map(u => u.name)));

  console.log('## own profile still works');
  t('A reads own state', (await a.call('GET', `/users/${userA.id}/state`)).status === 200);
  t('A logs own set',
    (await a.call('POST', `/users/${userA.id}/logs`, { dayId: 'pullA', exerciseId: 'pa1', kg: 50, reps: 5 })).status === 201);
  t('A reads own analytics', (await a.call('GET', `/users/${userA.id}/analytics`)).status === 200);

  console.log('## setup is closed once claimed');
  t('setup endpoint refuses after passwords exist',
    (await jar().call('POST', '/auth/setup', { passwords: { [nameA]: 'neuespasswort' } })).status === 400);
  t('me reports no pending setup', (await jar().call('GET', '/auth/me')).json.setupRequired === false);
  t('me hides profile names once claimed', (await jar().call('GET', '/auth/me')).json.profiles.length === 0);

  console.log('## password change');
  t('wrong current password is refused',
    (await a.call('POST', '/auth/password', { currentPassword: 'falsch', newPassword: 'nochlaenger1' })).status === 401);
  t('short new password is refused',
    (await a.call('POST', '/auth/password', { currentPassword: PW_A, newPassword: 'kurz' })).status === 400);

  console.log('## logout');
  const b = jar();
  await b.call('POST', '/auth/login', { name: nameB, password: PW_B });
  t('B signed in', (await b.call('GET', '/auth/me')).json.user.id === userB.id);
  await b.call('POST', '/auth/logout');
  t('session is dead after logout', (await b.call('GET', `/users/${userB.id}/state`)).status === 401);
  t('me reports signed out', (await b.call('GET', '/auth/me')).json.user === null);
} finally {
  await admin.call('DELETE', `/users/${userA.id}`);
  await admin.call('DELETE', `/users/${userB.id}`);
  console.log('\n# cleanup: throwaway profiles deleted');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
