import { IconHome, IconHomeFilled, IconCalendar, IconRecord, IconBolt, IconUser } from './Icons.jsx';

export default function BottomNav({ active, onChange, onOpenRecord }) {
  const isHome = active === 'Home';
  return (
    <div className="bnav-bar">
      <nav className="bnav" aria-label="Hauptnavigation">
        <button
          type="button"
          className={`nb${isHome ? ' active' : ''}`}
          onClick={() => onChange('Home')}
          aria-current={isHome ? 'page' : undefined}
        >
          {isHome ? <IconHomeFilled aria-hidden="true" /> : <IconHome strokeWidth={1.8} aria-hidden="true" />}
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`nb${active === 'Training' ? ' active' : ''}`}
          onClick={() => onChange('Training')}
          aria-current={active === 'Training' ? 'page' : undefined}
        >
          <IconCalendar strokeWidth={active === 'Training' ? 2.1 : 1.8} aria-hidden="true" />
          <span>Plan</span>
        </button>

        <button
          type="button"
          className="nb nb-record"
          onClick={onOpenRecord}
          aria-label="Aktivität oder Mahlzeit starten"
        >
          <IconRecord aria-hidden="true" />
          <span>Start</span>
        </button>

        <button
          type="button"
          className={`nb${active === 'Nutrition' ? ' active' : ''}`}
          onClick={() => onChange('Nutrition')}
          aria-current={active === 'Nutrition' ? 'page' : undefined}
        >
          <IconBolt strokeWidth={active === 'Nutrition' ? 2.1 : 1.8} aria-hidden="true" />
          <span>Ernährung</span>
        </button>

        <button
          type="button"
          className={`nb${active === 'Progress' ? ' active' : ''}`}
          onClick={() => onChange('Progress')}
          aria-current={active === 'Progress' ? 'page' : undefined}
        >
          <IconUser strokeWidth={active === 'Progress' ? 2.1 : 1.8} aria-hidden="true" />
          <span>Du</span>
        </button>
      </nav>
    </div>
  );
}
