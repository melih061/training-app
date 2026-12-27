import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { IS_LOCAL } from '../api.js';
import { COLOR_PALETTE } from '../util.js';
import { PLAN_TEMPLATES } from '../../../shared/seed-data.js';

export default function UserSwitcher({ onEditProfile }) {
  const { state, users, auth, logout, createUser, switchUser } = useApp();
  const noAuth = IS_LOCAL || auth.disabled;
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [template, setTemplate] = useState('upperLower');
  const [error, setError] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = e => {
      if (ref.current && !ref.current.contains(e.target)) { setOpen(false); setAdding(false); setError(null); }
    };
    const onKey = e => {
      if (e.key === 'Escape') { setOpen(false); setAdding(false); setError(null); }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = state?.user;
  if (!current) return null;

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) { setError('Name darf nicht leer sein'); return; }
    if (!noAuth && password.length < 8) { setError('Passwort braucht mindestens 8 Zeichen'); return; }
    const color = COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)].hex;
    const created = await createUser(trimmed, color, password, template);
    if (created) { setName(''); setPassword(''); setAdding(false); setOpen(false); }
  }

  const others = noAuth ? (users ?? []).filter(u => u.id !== current.id) : [];

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button
        className="user-pill"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Profilmenü für ${current.name}`}
      >
        <span className="user-dot" style={{ background: 'var(--s-2)', color: 'var(--ink-1)', border: '1px solid var(--line-2)' }} aria-hidden="true">
          {current.name[0]?.toUpperCase()}
        </span>
        <span className="user-pill-name">{current.name}</span>
      </button>

      {open && (
        <div className="user-menu" role="region" aria-label="Profilmenü">
          <div className="user-menu-head">
            <span className="user-dot" style={{ background: 'var(--s-2)', color: 'var(--ink-1)', border: '1px solid var(--line-2)' }} aria-hidden="true">
              {current.name[0]?.toUpperCase()}
            </span>
            <div>
              <div className="user-menu-name">{current.name}</div>
              <div className="user-menu-sub">{IS_LOCAL ? 'Auf diesem Gerät' : noAuth ? 'Aktives Profil' : 'Angemeldet'}</div>
            </div>
          </div>

          <div className="user-menu-sep" />

          {others.map(u => (
            <button
              key={u.id}
              className="user-menu-item"
              onClick={() => { setOpen(false); switchUser(u.id); }}
            >
              <span className="user-dot" style={{ background: 'var(--s-2)', color: 'var(--ink-1)', border: '1px solid var(--line-2)', width: 22, height: 22, fontSize: 10 }} aria-hidden="true">
                {u.name[0]?.toUpperCase()}
              </span>
              <span>{u.name}</span>
            </button>
          ))}
          {others.length > 0 && <div className="user-menu-sep" />}

          <button className="user-menu-item" onClick={() => { setOpen(false); onEditProfile?.(); }}>
            Profil &amp; Einstellungen
          </button>

          {adding ? (
            <form className="user-add-form" onSubmit={submit}>
              <input
                className="user-add-input"
                autoFocus
                value={name}
                maxLength={40}
                onChange={e => setName(e.target.value)}
                placeholder="Profilname"
                aria-label="Profilname"
              />
              <select
                className="field-select"
                value={template}
                onChange={e => setTemplate(e.target.value)}
                aria-label="Start-Vorlage"
              >
                {PLAN_TEMPLATES.map(t => (
                  <option key={t.key} value={t.key}>{t.name}</option>
                ))}
              </select>
              {!noAuth && (
                <input
                  className="user-add-input"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Passwort (min. 8 Zeichen)"
                  autoComplete="new-password"
                  aria-label="Passwort"
                />
              )}
              {error && <div className="auth-error" role="alert">{error}</div>}
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-secondary" type="button" style={{ flex: 1 }} onClick={() => { setAdding(false); setError(null); }}>
                  Abbrechen
                </button>
                <button className="user-add-btn" type="submit" style={{ flex: 1 }}>Anlegen</button>
              </div>
            </form>
          ) : (
            <button className="user-menu-item" onClick={() => setAdding(true)}>
              {noAuth ? '+ Weiteres Profil' : '+ Weiteres Konto'}
            </button>
          )}

          {!noAuth && (
            <>
              <div className="user-menu-sep" />
              <button className="user-menu-item" style={{ color: 'var(--bad)' }} onClick={logout}>
                Abmelden
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
