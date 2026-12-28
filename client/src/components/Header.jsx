import { useEffect, useState } from 'react';
import { fmtTime } from '../util.js';
import { IconClock, IconSpark } from './Icons.jsx';
import UserSwitcher from './UserSwitcher.jsx';
import { useApp } from '../state/AppState.jsx';

const TAB_TITLES = {
  Home: 'Home',
  Training: 'Plan',
  Progress: 'Du',
  Nutrition: 'Ernährung',
  Science: 'Wissen',
  Kelly: 'Kelly',
};

const DATE_FMT = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: '2-digit', month: 'short' });

export default function Header({ tab, user, timer, timerOpen, onToggleTimer, onEditProfile, onOpenKelly }) {
  const { pending, online } = useApp();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!timer.running) return;
    const bump = () => setTick(x => x + 1);
    const iv = setInterval(bump, 1000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', bump);
    };
  }, [timer.running]);

  const title = TAB_TITLES[tab] || 'Home';
  const dateLabel = DATE_FMT.format(new Date());
  const elapsed = timer.running ? Math.max(0, Date.now() - timer.start) : timer.elapsed;
  const isHome = tab === 'Home';
  const isKelly = tab === 'Kelly';
  const subtitle = isHome ? dateLabel : isKelly ? 'Fitness Coach' : (user.subtitle || user.name);

  return (
    <header className="header">
      {(!online || pending > 0) && (
        <div className={`sync-bar${online ? ' syncing' : ''}`} role="status">
          {online
            ? `${pending} ${pending === 1 ? 'Eintrag wird' : 'Einträge werden'} übertragen…`
            : `Offline · ${pending} ${pending === 1 ? 'Eintrag' : 'Einträge'} zwischengespeichert`}
        </div>
      )}
      <div className="header-top">
        <div className="header-id">
          <h1 className="header-title" style={isHome ? { fontSize: 26, fontWeight: 700, letterSpacing: '-0.025em' } : undefined}>
            {title}
          </h1>
          <div className="header-sub">{subtitle}</div>
        </div>
        <div className="header-right">
          {(!isHome || timer.running || elapsed > 0) && (
            <button
              className={`hbtn${timerOpen || timer.running ? ' active' : ''}`}
              onClick={onToggleTimer}
              aria-label="Workout-Stoppuhr umschalten"
              aria-expanded={timerOpen}
            >
              <IconClock strokeWidth={1.8} aria-hidden="true" />
              {(timer.running || elapsed > 0) && <span className="hbtn-time">{fmtTime(elapsed)}</span>}
            </button>
          )}
          {onOpenKelly && (
            <button
              type="button"
              className={`hbtn hbtn-kelly${isKelly ? ' active' : ''}`}
              onClick={onOpenKelly}
              aria-label="Kelly Fitness Coach öffnen"
              aria-current={isKelly ? 'page' : undefined}
            >
              <IconSpark width={15} height={15} strokeWidth={2} aria-hidden="true" />
              <span>Kelly</span>
            </button>
          )}
          <UserSwitcher onEditProfile={onEditProfile} />
        </div>
      </div>
    </header>
  );
}
