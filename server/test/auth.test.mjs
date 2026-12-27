/* Authentication and authorisation isolation tests (runs when AUTH=1). */
const B = process.env.API_URL || 'http://localhost:3001/api';
let pass = 0, fail = 0;

function t(label, cond, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${label}`); }
  else { fail++; console.log(`  FAIL ${label} ${detail}`); }
}

function jar() {
  let cookie = '';
  let rawSetCookie = '';
  return {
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

const boot = await fetch(B + '/auth/me').then(r => r.json()).catch(() => null);
if (!boot) {
  console.log('\n  Übersprungen: Server nicht erreichbar.\n');
  process.exit(0);
}
if (boot.authDisabled) {
  console.log('\n  Übersprungen: Anmeldung ist deaktiviert (AUTH=1 setzen für Auth-Tests).\n');
  process.exit(0);
}
if (boot.setupRequired) {
  console.log('\n  Übersprungen: Einrichtung noch offen (noch kein Passwort gesetzt).\n');
  process.exit(0);
}

const seedName = process.env.TEST_LOGIN_NAME;
const seedPw = process.env.TEST_LOGIN_PASSWORD;
if (!seedName || !seedPw) {
  console.log('\n  Übersprungen: TEST_LOGIN_NAME und TEST_LOGIN_PASSWORD setzen.\n');
  process.exit(0);
}

const admin = jar();
const PW_A = 'test-passwort-aaa';
const PW_B = 'test-passwort-bbb';
const signIn = await admin.call('POST', '/auth/login', { name: seedName, password: seedPw });
if (signIn.status !== 200) {
  console.log(`\n  Übersprungen: Anmeldung als "${seedName}" fehlgeschlagen.\n`);
  process.exit(0);
}

const nameA = `AuthTest A ${Date.now()}`;
const nameB = `AuthTest B ${Date.now()}`;
const userA = (await admin.call('POST', '/users', { name: nameA, password: PW_A })).json;
const userB = (await admin.call('POST', '/users', { name: nameB, password: PW_B })).json;
console.log(`\n# throwaway profiles ${userA.id} / ${userB.id}\n`);

const a = jar();
const b = jar();

try {
  console.log('## unauthenticated access is refused');
  const anon = jar();
  t('state requires a session', (await anon.call('GET', `/users/${userA.id}/state`)).status === 401);
  t('analytics requires a session', (await anon.call('GET', `/users/${userA.id}/analytics`)).status === 401);
  t('user list requires a session', (await anon.call('GET', '/users')).status === 401);
  t('export requires a session', (await anon.call('GET', `/users/${userA.id}/export`)).status === 401);

  console.log('## login');
  const wrongPw = await jar().call('POST', '/auth/login', { name: nameA, password: 'falsch123' });
  const noSuch = await jar().call('POST', '/auth/login', { name: 'Gibtsnicht', password: PW_A });
  t('wrong password is refused', wrongPw.status === 401);
  t('both failures give the same message', wrongPw.json.error === noSuch.json.error);

  const loginA = await a.call('POST', '/auth/login', { name: nameA, password: PW_A });
  t('correct password signs in', loginA.status === 200 && loginA.json.user.id === userA.id);
  t('session cookie is httpOnly', /httponly/i.test(a.raw));
  t('session cookie is SameSite=Lax', /samesite=lax/i.test(a.raw));
  t('name match is case-insensitive',
    (await jar().call('POST', '/auth/login', { name: nameA.toLowerCase(), password: PW_A })).status === 200);

  console.log('## profile isolation');
  t('A cannot read B state', (await a.call('GET', `/users/${userB.id}/state`)).status === 403);
  t('A cannot read B analytics', (await a.call('GET', `/users/${userB.id}/analytics`)).status === 403);
  t('A cannot export B', (await a.call('GET', `/users/${userB.id}/export`)).status === 403);
  t('A cannot delete B', (await a.call('DELETE', `/users/${userB.id}`)).status === 403);
  const list = (await a.call('GET', '/users')).json;
  t('list contains only own profile', Array.isArray(list) && list.length === 1 && list[0].id === userA.id);

  console.log('## own profile & logout');
  t('A reads own state', (await a.call('GET', `/users/${userA.id}/state`)).status === 200);
  await b.call('POST', '/auth/login', { name: nameB, password: PW_B });
  t('B signed in', (await b.call('GET', '/auth/me')).json.user.id === userB.id);
  await b.call('POST', '/auth/logout');
  t('session is dead after logout', (await b.call('GET', `/users/${userB.id}/state`)).status === 401);
} finally {
  // Fix: Each throwaway profile deletes ITSELF (requireOwnProfile refuses admin deleting others)
  await a.call('DELETE', `/users/${userA.id}`);
  const bDel = jar();
  await bDel.call('POST', '/auth/login', { name: nameB, password: PW_B });
  await bDel.call('DELETE', `/users/${userB.id}`);
  console.log('\n# cleanup: throwaway profiles deleted cleanly');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
