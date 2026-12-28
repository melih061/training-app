import { useId } from 'react';
import { IconChevronRight } from './Icons.jsx';

const CX = 80;
const CY = 80;
const STROKE_W = 10.5;

const RINGS = [
  { key: 'activity', r: 64, modifier: 'outer', gradStart: 0.42, gradMid: 0.88, gradEnd: 1 },
  { key: 'kcal', r: 48, modifier: 'mid', gradStart: 0.30, gradMid: 0.72, gradEnd: 0.90 },
  { key: 'water', r: 32, modifier: 'inner', gradStart: 0.22, gradMid: 0.56, gradEnd: 0.76 },
];

function clampRatio(val, goal, minGoal) {
  const safeVal = Number.isFinite(Number(val)) ? Math.max(0, Number(val)) : 0;
  const safeGoal = Math.max(minGoal, Number.isFinite(Number(goal)) ? Number(goal) : minGoal);
  return Math.min(1, safeVal / safeGoal);
}

export default function DailyActivityRingsCard({
  activityCurrent = 0,
  activityGoal = 16,
  activityLabel = 'Sätze',
  kcalCurrent = 0,
  kcalGoal = 2200,
  waterL = 0,
  waterGoalL = 3.0,
  onSeeAll,
}) {
  const uid = useId().replace(/:/g, '');

  const safeActivity = Number.isFinite(Number(activityCurrent)) ? Math.max(0, Number(activityCurrent)) : 0;
  const safeActivityGoal = Math.max(1, Number.isFinite(Number(activityGoal)) ? Number(activityGoal) : 1);
  const safeKcal = Number.isFinite(Number(kcalCurrent)) ? Math.max(0, Number(kcalCurrent)) : 0;
  const safeKcalGoal = Math.max(1, Number.isFinite(Number(kcalGoal)) ? Number(kcalGoal) : 1);
  const safeWater = Number.isFinite(Number(waterL)) ? Math.max(0, Number(waterL)) : 0;
  const safeWaterGoal = Math.max(0.25, Number.isFinite(Number(waterGoalL)) ? Number(waterGoalL) : 0.25);

  const ratios = {
    activity: clampRatio(safeActivity, safeActivityGoal, 1),
    kcal: clampRatio(safeKcal, safeKcalGoal, 1),
    water: clampRatio(safeWater, safeWaterGoal, 0.25),
  };

  const ringAria = `${activityLabel} ${Math.round(ratios.activity * 100)} Prozent, Kalorien ${Math.round(ratios.kcal * 100)} Prozent, Wasser ${Math.round(ratios.water * 100)} Prozent`;

  return (
    <section className="card dar-card" aria-label="Tagesaktivität">
      <div className="dar-head">
        <span className="section-lbl">Tagesaktivität</span>
        {onSeeAll && (
          <button type="button" className="dar-see-all" onClick={onSeeAll}>
            <span>Alle ansehen</span>
            <IconChevronRight width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="dar-layout">
        <div className="dar-metrics">
          <div className="dar-metric">
            <div className="dar-lbl">
              <span className="dar-dot dar-dot-outer" aria-hidden="true" />
              <span>{activityLabel}</span>
            </div>
            <div className="dar-val num">
              {safeActivity}
              <span> / {safeActivityGoal}</span>
            </div>
          </div>

          <div className="dar-metric">
            <div className="dar-lbl">
              <span className="dar-dot dar-dot-mid" aria-hidden="true" />
              <span>Kalorien</span>
            </div>
            <div className="dar-val num">
              {Math.round(safeKcal).toLocaleString('de-DE')}
              <span> / {Math.round(safeKcalGoal).toLocaleString('de-DE')} kcal</span>
            </div>
          </div>

          <div className="dar-metric">
            <div className="dar-lbl">
              <span className="dar-dot dar-dot-inner" aria-hidden="true" />
              <span>Wasser</span>
            </div>
            <div className="dar-val num">
              {safeWater.toFixed(1).replace('.', ',')}
              <span> / {safeWaterGoal.toFixed(1).replace('.', ',')} L</span>
            </div>
          </div>
        </div>

        <div className="dar-rings-wrap">
          <svg
            width="144"
            height="144"
            viewBox="0 0 160 160"
            className="dar-svg"
            role="img"
            aria-label={ringAria}
          >
            <defs>
              {RINGS.map(ring => (
                <linearGradient
                  key={ring.key}
                  id={`dar-grad-${uid}-${ring.key}`}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="var(--acc)" stopOpacity={ring.gradStart} />
                  <stop offset="52%" stopColor="var(--acc)" stopOpacity={ring.gradMid} />
                  <stop offset="100%" stopColor="var(--acc-btn)" stopOpacity={ring.gradEnd} />
                </linearGradient>
              ))}
            </defs>

            <g transform={`rotate(-90 ${CX} ${CY})`}>
              {RINGS.map(ring => {
                const circumference = 2 * Math.PI * ring.r;
                const ratio = ratios[ring.key];
                const dashOffset = circumference * (1 - ratio);

                return (
                  <g key={ring.key}>
                    <circle
                      cx={CX}
                      cy={CY}
                      r={ring.r}
                      fill="none"
                      strokeWidth={STROKE_W}
                      className={`dar-track dar-track-${ring.modifier}`}
                    />
                    {ratio > 0 && (
                      <circle
                        cx={CX}
                        cy={CY}
                        r={ring.r}
                        fill="none"
                        stroke={`url(#dar-grad-${uid}-${ring.key})`}
                        strokeWidth={STROKE_W}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className={`dar-arc dar-arc-${ring.modifier}`}
                      />
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
