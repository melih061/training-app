import { IconHome, IconDumbbell, IconTrend, IconApple, IconBrain } from './Icons.jsx';

/* Five tabs, not six. "Stats" duplicated the rebuilt Fortschritt tab almost
   entirely — its weekly bars, consistency figure and calendar all live there
   now. Six tabs on a 430px screen left each one 71px wide with an 8px label;
   five clear the 44px touch target with a readable 10px label. */
const TABS = [
  { id: 'Home', label: 'Heute', Icon: IconHome },
  { id: 'Training', label: 'Workout', Icon: IconDumbbell },
  { id: 'Progress', label: 'Fortschritt', Icon: IconTrend },
  { id: 'Nutrition', label: 'Ernährung', Icon: IconApple },
  { id: 'Science', label: 'Wissen', Icon: IconBrain },
];

export default function BottomNav({ active, onChange }) {
  return (
    <nav className="bnav" aria-label="Hauptnavigation">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} className={`nb${active === id ? ' active' : ''}`}
          onClick={() => onChange(id)} aria-current={active === id ? 'page' : undefined}>
          <Icon strokeWidth={1.8} aria-hidden="true" />
          <span className="nb-lbl">{label}</span>
        </button>
      ))}
    </nav>
  );
}
