import { useEffect, useId } from 'react';
import { IconCheck, IconTrophy } from './Icons.jsx';

export default function CompletionModal({ data, onClose }) {
  const titleId = useId();

  useEffect(() => {
    if (!data) return undefined;
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  const metrics = Array.isArray(data.metrics) ? data.metrics : [];

  return (
    <div
      className="complete-backdrop"
      onClick={e => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        className="complete-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="complete-check-ring" aria-hidden="true">
          <div className="complete-check-circle">
            <IconCheck width={34} height={34} strokeWidth={3} />
          </div>
        </div>

        {data.badgeText ? (
          <span className="complete-badge">{data.badgeText}</span>
        ) : null}

        <h2 id={titleId} className="complete-title">
          {data.title || 'Stark gemacht'}
        </h2>

        {data.subtitle ? (
          <p className="complete-sub">{data.subtitle}</p>
        ) : null}

        {metrics.length > 0 ? (
          <div className="complete-metrics">
            {metrics.map((metric, idx) => (
              <div key={`${metric.label}-${idx}`} className="complete-metric-pill">
                <span className="complete-metric-val">{metric.value}</span>
                <span className="complete-metric-lbl">{metric.label}</span>
              </div>
            ))}
          </div>
        ) : null}

        {data.trophyTitle ? (
          <div className="complete-trophy">
            <IconTrophy
              className="complete-trophy-ico"
              width={18}
              height={18}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Trophäe freigeschaltet: {data.trophyTitle}</span>
          </div>
        ) : null}

        <button
          type="button"
          className="complete-close-btn"
          onClick={onClose}
        >
          Schließen
        </button>
      </div>
    </div>
  );
}
