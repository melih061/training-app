/* Shared test helpers supporting both AUTH=0 (default local) and AUTH=1 (production). */

export const BASE = process.env.API_URL || 'http://localhost:3001/api';

export function jar() {
  let cookie = '';
  let rawSetCookie = '';
  return {
    get raw() { return rawSetCookie; },
    get cookie() { return cookie; },
    async call(method, path, body) {
      const res = await fetch(BASE + path, {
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
      try { json = await res.json(); } catch { /* empty body */ }
      return { status: res.status, json, headers: res.headers };
    },
  };
}

export async function signInFromEnv() {
  const boot = await fetch(BASE + '/auth/me').then(r => r.json()).catch(() => null);
  if (!boot) return { skip: 'Server nicht erreichbar — läuft "npm run start"?' };
  if (boot.authDisabled) {
    return { session: jar(), user: boot.user, authDisabled: true };
  }
  if (boot.setupRequired) return { skip: 'Einrichtung noch offen — zuerst Passwörter vergeben.' };

  const name = process.env.TEST_LOGIN_NAME;
  const password = process.env.TEST_LOGIN_PASSWORD;
  if (!name || !password) {
    return { skip: 'TEST_LOGIN_NAME und TEST_LOGIN_PASSWORD setzen (siehe README).' };
  }
  const session = jar();
  const res = await session.call('POST', '/auth/login', { name, password });
  if (res.status !== 200) return { skip: `Anmeldung als "${name}" fehlgeschlagen: ${res.json?.error}` };
  return { session, user: res.json.user, authDisabled: false };
}

export async function createThrowaway(adminSession, label, authDisabled = false) {
  const name = `${label} ${Date.now()}`;
  const password = 'throwaway-test-password';
  const created = await adminSession.call('POST', '/users', { name, password });
  if (created.status !== 201) throw new Error(`Testprofil fehlgeschlagen: ${created.json?.error}`);
  if (authDisabled) return { user: created.json, session: jar() };
  const session = jar();
  const login = await session.call('POST', '/auth/login', { name, password });
  if (login.status !== 200) throw new Error(`Anmeldung am Testprofil fehlgeschlagen: ${login.json?.error}`);
  return { user: created.json, session };
}

export function skip(message) {
  console.log(`\n  Übersprungen: ${message}\n`);
  process.exit(0);
}
