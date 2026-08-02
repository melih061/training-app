import { useState } from 'react';
import { api } from '../api.js';

/* Sign-in and the one-time setup that claims a fresh deployment.
 *
 * The name is a free-text field rather than a list of profiles: showing the
 * existing names would tell anyone who finds the URL exactly which accounts to
 * attack. Matching is case-insensitive, so "anna" matches "Anna". */
export default function Login({ profiles, setupRequired, onSignedIn }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // setup mode: one password field per existing profile
  const [setupPws, setSetupPws] = useState(() =>
    Object.fromEntries((profiles || []).map(p => [p, ''])));
  const [repeat, setRepeat] = useState({});

  async function submitLogin(e) {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      await api.login(name.trim(), password);
      await onSignedIn();
    } catch (err) {
      setError(err.message || 'Anmeldung fehlgeschlagen');
      setPassword('');
    } finally { setBusy(false); }
  }

  async function submitSetup(e) {
    e.preventDefault();
    setError(null);
    for (const p of profiles) {
      if ((setupPws[p] || '').length < 8) { setError(`Passwort für „${p}" braucht mindestens 8 Zeichen`); return; }
      if (setupPws[p] !== repeat[p]) { setError(`Die Passwörter für „${p}" stimmen nicht überein`); return; }
    }
    setBusy(true);
    try {
      await api.setup(setupPws);
      await api.login(profiles[0], setupPws[profiles[0]]);
      await onSignedIn();
    } catch (err) {
      setError(err.message || 'Einrichtung fehlgeschlagen');
    } finally { setBusy(false); }
  }

  if (setupRequired) {
    return (
      <div className="auth">
        <div className="auth-card">
          <div className="auth-brand">Training</div>
          <h1 className="auth-title">Einrichten</h1>
          <p className="auth-copy">
            Diese Installation ist noch ungeschützt. Vergib jetzt für jedes Profil ein
            Passwort — danach ist die Einrichtung dauerhaft geschlossen.
          </p>
          <form onSubmit={submitSetup}>
            {profiles.map(p => (
              <div key={p} className="auth-group">
                <div className="auth-group-name">{p}</div>
                <input className="auth-input" type="password" autoComplete="new-password"
                  placeholder="Passwort (min. 8 Zeichen)" value={setupPws[p] || ''}
                  onChange={e => setSetupPws(s => ({ ...s, [p]: e.target.value }))} />
                <input className="auth-input" type="password" autoComplete="new-password"
                  placeholder="Passwort wiederholen" value={repeat[p] || ''}
                  onChange={e => setRepeat(s => ({ ...s, [p]: e.target.value }))} />
              </div>
            ))}
            {error && <div className="auth-error">{error}</div>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? 'Wird gespeichert…' : 'Passwörter setzen'}
            </button>
          </form>
          <p className="auth-note">
            Du kannst überall dasselbe Passwort vergeben. Getrennte Passwörter bedeuten,
            dass ein geleaktes Passwort nicht gleich alle Profile öffnet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <div className="auth-brand">Training</div>
        <h1 className="auth-title">Anmelden</h1>
        <form onSubmit={submitLogin}>
          <input className="auth-input" type="text" autoComplete="username" autoCapitalize="none"
            placeholder="Name" value={name} onChange={e => setName(e.target.value)}
            aria-label="Name" autoFocus />
          <input className="auth-input" type="password" autoComplete="current-password"
            placeholder="Passwort" value={password} onChange={e => setPassword(e.target.value)}
            aria-label="Passwort" />
          {error && <div className="auth-error">{error}</div>}
          <button className="auth-submit" type="submit" disabled={busy || !name.trim() || !password}>
            {busy ? 'Wird geprüft…' : 'Anmelden'}
          </button>
        </form>
      </div>
    </div>
  );
}
