import { useMemo, useState } from 'react';
import { IconArrowUpRight, IconCheck, IconChevronDown } from './Icons.jsx';
import exSquatImg from '../assets/figures/ex-squat.jpg';
import exRdlImg from '../assets/figures/ex-rdl.jpg';
import exPressImg from '../assets/figures/ex-press.jpg';

const DEMOS = [
  {
    key: 'squat',
    title: 'Kniebeuge',
    focus: 'Quadrizeps · Gesäß',
    img: exSquatImg,
    alt: '3D-Modell Kniebeuge mit Langhantel',
    cues: [
      'Rumpf fest anspannen (Bracing)',
      'Knie stabil über die Fußspitzen führen',
      'Volle Tiefe mit neutralem Rücken halten',
    ],
    matchKeywords: ['kniebeuge', 'squat', 'beinpresse'],
  },
  {
    key: 'rdl',
    title: 'RDL',
    focus: 'Beinbeuger · Gesäß',
    img: exRdlImg,
    alt: '3D-Modell Rumänisches Kreuzheben mit Langhantel',
    cues: [
      'Hüfte weit nach hinten schieben',
      'Stange eng an den Schienbeinen führen',
      'Dehnung im Beinbeuger, Rücken neutral',
    ],
    matchKeywords: ['rdl', 'rumän', 'kreuzheben', 'deadlift'],
  },
  {
    key: 'press',
    title: 'Schulterdrücken',
    focus: 'Schultern · Trizeps',
    img: exPressImg,
    alt: '3D-Modell Schulterdrücken mit Kurzhanteln',
    cues: [
      'Ellenbogen leicht vor der Schulterachse',
      'Gesäß und Bauch fest, kein Hohlkreuz',
      'Über Kopf sauber strecken und kontrollieren',
    ],
    matchKeywords: ['schulterdrücken', 'overhead', 'military', 'schrägbank'],
  },
];

function findMatchInPlan(plan, keywords) {
  if (!Array.isArray(plan)) return null;
  for (const day of plan) {
    if (!Array.isArray(day?.exercises)) continue;
    for (const ex of day.exercises) {
      const name = String(ex?.name || '').toLowerCase();
      if (keywords.some(kw => name.includes(kw))) {
        return { dayId: day.id, dayName: day.name, exId: ex.id, exName: ex.name };
      }
    }
  }
  return null;
}

export default function ExerciseDemoShowcase({ plan, onJumpToExercise }) {
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState('squat');

  const active = DEMOS.find(d => d.key === activeKey) || DEMOS[0];

  const match = useMemo(
    () => findMatchInPlan(plan, active.matchKeywords),
    [plan, active.matchKeywords]
  );

  return (
    <section className={`card ex-demo-card${open ? ' open' : ''}`} aria-label="Technik-Fokus">
      <button
        type="button"
        className="ex-demo-head"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <div className="ex-demo-head-text">
          <div className="ex-demo-head-title">Technik-Fokus · 3 Schlüsselübungen</div>
          <div className="card-meta">Kniebeuge · RDL · Schulterdrücken</div>
        </div>
        <span className={`ex-demo-chev${open ? ' open' : ''}`} aria-hidden="true">
          <IconChevronDown width={18} height={18} strokeWidth={2} />
        </span>
      </button>

      {open && (
        <div className="ex-demo-body">
          <div className="seg" role="tablist" aria-label="Übung wählen">
            {DEMOS.map(demo => (
              <button
                key={demo.key}
                type="button"
                role="tab"
                aria-selected={active.key === demo.key}
                className={`seg-btn${active.key === demo.key ? ' acc active' : ''}`}
                onClick={() => setActiveKey(demo.key)}
              >
                {demo.title}
              </button>
            ))}
          </div>

          <div className="ex-demo-stage">
            <div className="ex-demo-rim" aria-hidden="true" />
            <img
              src={active.img}
              alt={active.alt}
              className="ex-demo-img"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="ex-demo-info">
            <div className="ex-demo-kicker">{active.focus}</div>
            <ul className="ex-cue-list">
              {active.cues.map((cue, idx) => (
                <li key={idx} className="ex-cue-item">
                  <span className="ex-cue-ico" aria-hidden="true">
                    <IconCheck width={13} height={13} strokeWidth={2.5} />
                  </span>
                  <span>{cue}</span>
                </li>
              ))}
            </ul>

            {match && (
              <button
                type="button"
                className="btn-secondary ex-demo-jump"
                onClick={() => onJumpToExercise?.(match.dayId, match.exId)}
              >
                <span>Im Plan öffnen ({match.exName})</span>
                <IconArrowUpRight width={16} height={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
