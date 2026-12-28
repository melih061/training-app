import { useEffect } from 'react';
import {
  IconArrowUpRight,
  IconBarcode,
  IconCamera,
  IconChevronRight,
  IconMapPin,
  IconRun,
  IconSpark,
  IconX,
} from './Icons.jsx';
import heroAthleteImg from '../assets/figures/hero-athlete.jpg';
import exPressImg from '../assets/figures/ex-press.jpg';
import exSquatImg from '../assets/figures/ex-squat.jpg';

function pickHeroFigure(todayPlan) {
  const text = `${todayPlan?.name || ''} ${todayPlan?.focus || ''}`.toLowerCase();
  if (/squat|unterkörper|beine/.test(text)) return exSquatImg;
  if (/push|oberkörper|brust|schulter/.test(text)) return exPressImg;
  return heroAthleteImg;
}

const ACTION_ROWS = [
  {
    key: 'gps',
    title: 'GPS-Lauf / Cardio',
    sub: 'Live-Karte, Pace, Splits & GPX',
    Icon: IconRun,
  },
  {
    key: 'camera',
    title: 'Foto-Scan',
    sub: 'KI-Schätzung mit Gramm-Regler',
    Icon: IconCamera,
  },
  {
    key: 'barcode',
    title: 'Barcode scannen',
    sub: 'Open Food Facts DE',
    Icon: IconBarcode,
  },
];

export default function RecordLauncherSheet({
  open,
  onClose,
  todayPlan,
  onStartWorkout,
  onStartGps,
  onOpenMap,
  onOpenCamera,
  onOpenBarcode,
  onOpenCoach,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const heroImg = pickHeroFigure(todayPlan);
  const heroTitle = todayPlan ? todayPlan.name : 'Krafttraining';
  const heroMeta = todayPlan
    ? `${todayPlan.exercises?.length ?? 0} Übungen · ${todayPlan.sets ?? 0} Sätze · ~${todayPlan.mins ?? 0} Min`
    : 'Trainingsplan öffnen';

  const rowHandlers = {
    gps: onStartGps,
    camera: onOpenCamera,
    barcode: onOpenBarcode,
  };

  return (
    <div
      className="sheet-backdrop"
      onClick={e => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        className="sheet launch-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Aktivität oder Mahlzeit starten"
      >
        <div className="sheet-head">
          <h2 className="sheet-title">Aufzeichnen</h2>
          <button
            type="button"
            className="sheet-close"
            onClick={onClose}
            aria-label="Schließen"
          >
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body launch-body">
          <button
            type="button"
            className="launch-hero-card"
            onClick={() => { onClose?.(); onStartWorkout?.(); }}
          >
            <img
              src={heroImg}
              alt=""
              className="launch-hero-bg"
              aria-hidden="true"
              draggable="false"
            />
            <span className="launch-hero-scrim" aria-hidden="true" />
            <div className="launch-hero-content">
              <span className="launch-hero-kicker">HEUTE · KRAFT</span>
              <span className="launch-hero-title">{heroTitle}</span>
              <span className="launch-hero-meta">{heroMeta}</span>
            </div>
            <span className="launch-hero-arrow" aria-hidden="true">
              <IconArrowUpRight width={18} height={18} strokeWidth={2.2} />
            </span>
          </button>

          <div className="launch-list">
            {ACTION_ROWS.map(({ key, title, sub, Icon }) => (
              <button
                key={key}
                type="button"
                className="launch-row"
                onClick={() => { onClose?.(); rowHandlers[key]?.(); }}
              >
                <span className="launch-row-ico" aria-hidden="true">
                  <Icon width={18} height={18} strokeWidth={1.9} />
                </span>
                <span className="launch-row-body">
                  <span className="launch-row-title">{title}</span>
                  <span className="launch-row-sub">{sub}</span>
                </span>
                <IconChevronRight
                  className="launch-row-chev"
                  width={17}
                  height={17}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          <div className="launch-foot-row">
            <button
              type="button"
              className="launch-foot-btn"
              onClick={() => { onClose?.(); onOpenMap?.(); }}
            >
              <IconMapPin width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Karte &amp; Routen</span>
            </button>
            <button
              type="button"
              className="launch-foot-btn"
              onClick={() => { onClose?.(); onOpenCoach?.(); }}
            >
              <IconSpark width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Kelly Coach</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
