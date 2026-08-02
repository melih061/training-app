import { greeting } from '../util.js';
import { IconClock } from './Icons.jsx';
import UserSwitcher from './UserSwitcher.jsx';
import { useApp } from '../state/AppState.jsx';

export default function Header({ user, streak, onToggleTimer, onEditProfile }) {
  const { pending, online } = useApp();
  return (
    <header className="header">
      {/* never leave the user guessing whether a set actually reached the
          server — offline and unsent counts are stated, not hidden */}
      {(!online || pending > 0) && (
        <div className={`sync-bar${online ? ' syncing' : ''}`} role="status">
          {online
            ? `${pending} ${pending === 1 ? 'Eintrag wird' : 'Einträge werden'} übertragen…`
            : `Offline · ${pending} ${pending === 1 ? 'Eintrag' : 'Einträge'} zwischengespeichert`}
        </div>
      )}
      <div className="header-top">
        <div className="header-id">
          <div className="built-for">{greeting()}</div>
          <button className="header-name-btn" onClick={onEditProfile} title="Profil bearbeiten">
            <span className="header-name">{user.name}</span>
          </button>
          <div className="header-sub">{user.subtitle || 'Profil einrichten'}</div>
        </div>
        <div className="header-right">
          <div className="header-right-row">
            <UserSwitcher onEditProfile={onEditProfile} />
          </div>
          <div className="header-right-row">
            <div className="streak-pill">
              <div>
                <div className="streak-num">{streak?.count ?? 0}</div>
                <div className="streak-lbl">Streak</div>
              </div>
            </div>
            <button className="hbtn" onClick={onToggleTimer} aria-label="Timer">
              <IconClock />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
