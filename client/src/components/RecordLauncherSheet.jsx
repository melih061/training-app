import { IconBarcode, IconBrain, IconCamera, IconDumbbell, IconMapPin, IconRun, IconX } from './Icons.jsx';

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
  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Aktivität oder Mahlzeit starten">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Aufzeichnen</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="launch-grid">
            <button
              type="button"
              className="launch-card primary"
              onClick={() => { onClose(); onStartWorkout(); }}
            >
              <span className="launch-icon"><IconDumbbell width={18} height={18} strokeWidth={2} aria-hidden="true" /></span>
              <span className="launch-title">Krafttraining</span>
              <span className="launch-sub">{todayPlan ? todayPlan.name : 'Trainingsplan öffnen'}</span>
            </button>

            <button
              type="button"
              className="launch-card"
              onClick={() => { onClose(); onStartGps(); }}
            >
              <span className="launch-icon"><IconRun width={18} height={18} strokeWidth={2} aria-hidden="true" /></span>
              <span className="launch-title">GPS-Lauf / Cardio</span>
              <span className="launch-sub">Live-Karte, Pace, Splits &amp; GPX</span>
            </button>

            <button
              type="button"
              className="launch-card"
              onClick={() => { onClose(); onOpenCamera(); }}
            >
              <span className="launch-icon"><IconCamera width={18} height={18} strokeWidth={2} aria-hidden="true" /></span>
              <span className="launch-title">Foto-Scan</span>
              <span className="launch-sub">KI-Schätzung mit Gramm-Regler</span>
            </button>

            <button
              type="button"
              className="launch-card"
              onClick={() => { onClose(); onOpenBarcode(); }}
            >
              <span className="launch-icon"><IconBarcode width={18} height={18} strokeWidth={2} aria-hidden="true" /></span>
              <span className="launch-title">Barcode</span>
              <span className="launch-sub">Open Food Facts DE Scanner</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => { onClose(); onOpenMap?.(); }}
            >
              <IconMapPin width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
              Karte &amp; Routen
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ flex: 1 }}
              onClick={() => { onClose(); onOpenCoach(); }}
            >
              <IconBrain width={15} height={15} strokeWidth={1.9} aria-hidden="true" />
              Coach
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
