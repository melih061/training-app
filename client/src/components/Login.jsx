import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ profiles = [], setupRequired = false, onSignedIn }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [setupPws, setSetupPws] = useState(() => Object.fromEntries(profiles.map(p => [p, ''])));
  const [repeat, setRepeat] = useState(() => Object.fromEntries(profiles.map(p => [p, ''])));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submitLogin(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.login(name.trim(), password);
      await onSignedIn();
    } catch (err) {
      setError(err.message || 'Anmeldung fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  }

  async function submitSetup(e) {
    e.preventDefault();
    setError(null);
    for (const p of profiles) {
      if ((setupPws[p] || '').length < 8) { setError(`Passwort für „${p}" braucht mindestens 8 Zeichen`); return; }
      if (setupPws[p] !== repeat[p]) { setError(`Passwörter für „${p}" stimmen nicht überein`); return; }
    }
    setBusy(true);
    try {
      await api.setup(setupPws);
      await api.login(profiles[0], setupPws[profiles[0]]);
      await onSignedIn();
    } catch (err) {
      setError(err.message || 'Einrichtung fehlgeschlagen');
    } finally {
      setBusy(false);
    }
  }

  if (setupRequired) {
    return (
      <div className="auth">
        <div className="auth-card">
          <div className="auth-brand">Training</div>
          <h1 className="auth-title">Einrichten</h1>
          <p className="auth-copy">
            Vergib für jedes Profil ein eigenes Passwort (mind. 8 Zeichen) — danach ist die Einrichtung geschlossen.
          </p>
          <form onSubmit={submitSetup} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {profiles.map(p => (
              <div key={p} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label className="field-lbl" htmlFor={`pw-${p}`}>{p}</label>
                <input id={`pw-${p}`} className="field-input" type="password" autoComplete="new-password"
                  placeholder="Passwort (min. 8 Zeichen)" value={setupPws[p] || ''}
                  onChange={e => setSetupPws(s => ({ ...s, [p]: e.target.value }))} />
                <input className="field-input" type="password" autoComplete="new-password"
                  placeholder="Passwort wiederholen" aria-label={`Passwort für ${p} wiederholen`}
                  value={repeat[p] || ''}
                  onChange={e => setRepeat(s => ({ ...s, [p]: e.target.value }))} />
              </div>
            ))}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="btn-primary" type="submit" disabled={busy}>
              {busy ? 'Speichert…' : 'Passwörter festlegen'}
            </button>
          </form>
          <p className="auth-note">
            Getrennte Passwörter sorgen dafür, dass ein bekannt gewordenes Passwort nicht gleich alle Profile öffnet.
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
        <form onSubmit={submitLogin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label className="field">
            <span className="field-lbl">Profilname</span>
            <input className="field-input" type="text" autoComplete="username" autoCapitalize="none" autoFocus
              value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-lbl">Passwort</span>
            <input className="field-input" type="password" autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="btn-primary" type="submit" disabled={busy || !name.trim() || !password}>
            {busy ? 'Prüft…' : 'Anmelden'}
          </button>
        </form>
      </div>
    </div>
  );
}
