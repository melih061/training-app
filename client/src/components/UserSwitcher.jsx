import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';

/* Account menu. This used to switch freely between profiles; with logins that
   is gone — a session belongs to one profile, and reaching another means
   signing in as them. What is left is: edit profile, add an account, sign out. */
export default function UserSwitcher({ onEditProfile }) {
  const { state, logout, createUser } = useApp();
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
    if (password.length < 8) { setError('Passwort braucht mindestens 8 Zeichen'); return; }
    const created = await createUser(trimmed, randColor(), password);
    if (created) { setName(''); setPassword(''); setAdding(false); setOpen(false); }
  }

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
              <div className="user-menu-sub">Angemeldet</div>
            </div>
          </div>
          <div className="user-menu-sep" />
          <button className="user-menu-item" onClick={() => { setOpen(false); onEditProfile?.(); }}>
            <span className="user-menu-name" style={{ color: 'var(--ink-2)' }}>Profil bearbeiten</span>
          </button>
          {adding ? (
            <form className="user-add-form" onSubmit={submit}>
              <input className="user-add-input" autoFocus value={name} maxLength={40}
                onChange={e => setName(e.target.value)} placeholder="Name" autoCapitalize="none" />
              <input className="user-add-input" type="password" value={password}
                onChange={e => setPassword(e.target.value)} placeholder="Passwort (min. 8)"
                autoComplete="new-password" />
              {error && <div className="auth-error" style={{ margin: 0 }}>{error}</div>}
              <button className="user-add-btn" type="submit">Anlegen</button>
            </form>
          ) : (
            <button className="user-menu-item" onClick={() => setAdding(true)}>
              <span className="user-menu-name" style={{ color: 'var(--ink-2)' }}>＋ Weiteres Konto</span>
            </button>
          )}
          <div className="user-menu-sep" />
          <button className="user-menu-item" onClick={logout}>
            <span className="user-menu-name" style={{ color: 'var(--bad)' }}>Abmelden</span>
          </button>
        </div>
      )}
    </div>
  );
}

function randColor() {
  const palette = ['#C8FF00', '#FF2D87', '#3B9EFF', '#39D353', '#BF5AF2', '#FF9F0A', '#32ADE6'];
  return palette[Math.floor(Math.random() * palette.length)];
}
