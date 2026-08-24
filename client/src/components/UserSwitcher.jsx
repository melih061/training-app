import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { IS_LOCAL } from '../api.js';

/* Account menu. Two shapes, because the two builds differ:
   - server build: a session belongs to one profile, so reaching another means
     signing in as them — edit profile, add an account, sign out.
   - static build (GitHub Pages): there are no accounts at all, the data lives in
     this browser. Profiles are just folders on this device, so switching is free
     and there is nothing to sign out of. */
export default function UserSwitcher({ onEditProfile }) {
  const { state, users, logout, createUser, switchUser } = useApp();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = e => {
      if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setAdding(false); setError(null); }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const current = state?.user;
  if (!current) return null;

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) return;
    // the static build has no accounts, so a password would protect nothing
    if (!IS_LOCAL && password.length < 8) { setError('Passwort braucht mindestens 8 Zeichen'); return; }
    const created = await createUser(trimmed, randColor(), password);
    if (created) { setName(''); setPassword(''); setAdding(false); setOpen(false); }
  }

  const others = IS_LOCAL ? (users ?? []).filter(u => u.id !== current.id) : [];

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="user-pill" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="user-dot" style={{ background: current.color }}>{current.name[0]?.toUpperCase()}</span>
        <span className="user-pill-name">{current.name}</span>
      </button>
      {open && (
        <div className="user-menu" role="menu">
          <div className="user-menu-head">
            <span className="user-dot" style={{ background: current.color, width: 26, height: 26 }}>
              {current.name[0]?.toUpperCase()}
            </span>
            <div>
              <div className="user-menu-name">{current.name}</div>
              <div className="user-menu-sub">{IS_LOCAL ? 'Auf diesem Gerät' : 'Angemeldet'}</div>
            </div>
          </div>
          <div className="user-menu-sep" />
          {others.map(u => (
            <button key={u.id} className="user-menu-item"
              onClick={() => { setOpen(false); switchUser(u.id); }}>
              <span className="user-dot" style={{ background: u.color, width: 22, height: 22 }}>
                {u.name[0]?.toUpperCase()}
              </span>
              <span className="user-menu-name" style={{ color: 'var(--ink-2)' }}>{u.name}</span>
            </button>
          ))}
          {others.length > 0 && <div className="user-menu-sep" />}
          <button className="user-menu-item" onClick={() => { setOpen(false); onEditProfile?.(); }}>
            <span className="user-menu-name" style={{ color: 'var(--ink-2)' }}>Profil bearbeiten</span>
          </button>
          {adding ? (
            <form className="user-add-form" onSubmit={submit}>
              <input className="user-add-input" autoFocus value={name} maxLength={40}
                onChange={e => setName(e.target.value)} placeholder="Name" autoCapitalize="none" />
              {!IS_LOCAL && (
                <input className="user-add-input" type="password" value={password}
                  onChange={e => setPassword(e.target.value)} placeholder="Passwort (min. 8)"
                  autoComplete="new-password" />
              )}
              {error && <div className="auth-error" style={{ margin: 0 }}>{error}</div>}
              <button className="user-add-btn" type="submit">Anlegen</button>
            </form>
          ) : (
            <button className="user-menu-item" onClick={() => setAdding(true)}>
              <span className="user-menu-name" style={{ color: 'var(--ink-2)' }}>
                {IS_LOCAL ? '＋ Weiteres Profil' : '＋ Weiteres Konto'}
              </span>
            </button>
          )}
          {/* No sign-out in the static build: there is no session, and signing
              out would strand the app on a login screen it cannot serve. */}
          {!IS_LOCAL && (
            <>
              <div className="user-menu-sep" />
              <button className="user-menu-item" onClick={logout}>
                <span className="user-menu-name" style={{ color: 'var(--bad)' }}>Abmelden</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function randColor() {
  const palette = ['#C8FF00', '#FF2D87', '#3B9EFF', '#39D353', '#BF5AF2', '#FF9F0A', '#32ADE6'];
  return palette[Math.floor(Math.random() * palette.length)];
}
