import { useState } from 'react';
import { DE } from '../util.js';
import { IconTrophy } from './Icons.jsx';
import heroAthleteImg from '../assets/figures/hero-athlete.jpg';

const CX = 130;
const CY = 124;
const R = 98;
const ARC_PATH = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
const ARC_LEN = Math.PI * R;

export default function TopStageHero({
  readiness,
  completedWorkouts = 0,
  plannedWorkoutsCount = 0,
  weekPct = 0,
  weekDays = [],
  selectedDow,
  onSelectDow,
  onOpenTrophies,
  trophiesUnlocked = 0,
  trophiesTotal = 12,
}) {
  const [mode, setMode] = useState('readiness');

  const isReadiness = mode === 'readiness';
  const rawScore = Number(readiness?.score ?? 76);
  const clampedReadiness = Math.max(0, Math.min(100, Math.round(rawScore)));
  const clampedWeekPct = Math.max(0, Math.min(100, Number(weekPct) || 0));

  const pct = isReadiness ? clampedReadiness : clampedWeekPct;
  const f = pct / 100;
  const dashOffset = ARC_LEN * (1 - f);
  const theta = Math.PI * (1 - f);
  const tipX = CX + R * Math.cos(theta);
  const tipY = CY - R * Math.sin(theta);

  const kicker = isReadiness ? 'READINESS' : 'WOCHENZIEL';
  const scoreMain = isReadiness ? clampedReadiness : completedWorkouts;
  const scoreSub = isReadiness ? '/100' : `/${plannedWorkoutsCount}`;
  const statusLabel = isReadiness
    ? readiness?.label || 'Bereit'
    : `${Math.round(clampedWeekPct)}% erfüllt`;

  return (
    <section className="top-stage" aria-label="Tagesstatus und Wochenübersicht">
      <div className="top-stage-head">
        <span className="top-stage-kicker">{kicker}</span>
        <div className="top-stage-actions">
          {onOpenTrophies && (
            <button
              type="button"
              className="stage-trophy-btn"
              onClick={onOpenTrophies}
              aria-label={`Trophäen öffnen: ${trophiesUnlocked} von ${trophiesTotal} erreicht`}
            >
              <IconTrophy width={14} height={14} strokeWidth={2} aria-hidden="true" />
              <span className="num">{trophiesUnlocked}/{trophiesTotal}</span>
            </button>
          )}
          <div className="top-stage-toggle" role="tablist" aria-label="Anzeige wechseln">
            <button
              type="button"
              role="tab"
              aria-selected={isReadiness}
              className={`stage-tab${isReadiness ? ' active' : ''}`}
              onClick={() => setMode('readiness')}
            >
              Readiness
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isReadiness}
              className={`stage-tab${!isReadiness ? ' active' : ''}`}
              onClick={() => setMode('week')}
            >
              Woche
            </button>
          </div>
        </div>
      </div>

      <div className="stage-layered">
        {/* Layer 0: Fine topographic kinetic contour lines */}
        <svg
          className="stage-contours"
          viewBox="0 0 440 220"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <path
            d="M -24 54 C 78 18, 168 108, 286 52 C 354 20, 404 38, 464 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
          />
          <path
            d="M -18 118 C 92 72, 172 162, 294 114 C 362 88, 412 104, 468 78"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
          />
          <path
            d="M -26 178 C 86 142, 194 214, 318 164 C 382 138, 422 152, 466 136"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.7"
          />
        </svg>

        {/* Layer 1: Decorative kinetic S-curve ribbon behind everything */}
        <svg
          className="stage-kinetic-ribbon"
          viewBox="0 0 440 220"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="stageRibbonGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--acc)" stopOpacity="0" />
              <stop offset="22%" stopColor="var(--acc)" stopOpacity="0.85" />
              <stop offset="58%" stopColor="var(--acc-btn)" stopOpacity="1" />
              <stop offset="84%" stopColor="var(--acc)" stopOpacity="0.65" />
              <stop offset="100%" stopColor="var(--acc)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="stageRibbonEcho" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--acc)" stopOpacity="0" />
              <stop offset="40%" stopColor="var(--acc)" stopOpacity="0.45" />
              <stop offset="78%" stopColor="var(--acc-btn)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--acc)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M -28 192 C 62 178, 114 48, 224 88 C 316 121, 344 38, 468 24"
            fill="none"
            stroke="url(#stageRibbonGrad)"
            strokeWidth="34"
            strokeLinecap="round"
            className="stage-ribbon-main"
          />
          <path
            d="M -20 156 C 84 198, 168 128, 258 148 C 332 164, 386 106, 464 92"
            fill="none"
            stroke="url(#stageRibbonEcho)"
            strokeWidth="12"
            strokeLinecap="round"
            className="stage-ribbon-echo"
          />
        </svg>

        {/* Layer 2: Background athlete silhouette with seamless atmospheric rim & radial fade */}
        <div className="stage-bg-figure" aria-hidden="true">
          <div className="stage-bg-rim" />
          <img
            src={heroAthleteImg}
            alt=""
            aria-hidden="true"
            className="stage-bg-img"
            loading="eager"
            decoding="async"
          />
        </div>

        {/* Layer 3: Foreground razor-sharp semicircular arc score gauge */}
        <div className="stage-arc-overlay">
          <svg
            viewBox="0 0 260 148"
            className="stage-arc-svg"
            role="img"
            aria-label={`${kicker}: ${scoreMain}${scoreSub}, ${statusLabel}`}
          >
            <defs>
              <linearGradient id="stageArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--acc)" stopOpacity="0.65" />
                <stop offset="55%" stopColor="var(--acc)" />
                <stop offset="100%" stopColor="var(--acc-btn)" />
              </linearGradient>
            </defs>
            <path
              d={ARC_PATH}
              className="stage-arc-track"
              fill="none"
              strokeWidth="13"
              strokeLinecap="round"
            />
            {f > 0.005 && (
              <path
                d={ARC_PATH}
                fill="none"
                stroke="url(#stageArcGrad)"
                strokeWidth="13"
                strokeLinecap="round"
                strokeDasharray={ARC_LEN}
                strokeDashoffset={dashOffset}
                className="stage-arc-fill"
              />
            )}
            <circle cx={tipX} cy={tipY} r="10" className="stage-arc-tip-halo" />
            <circle cx={tipX} cy={tipY} r="4.8" className="stage-arc-tip-core" />
          </svg>
          <div className="stage-arc-readout">
            <div className="stage-score num">
              {scoreMain}
              <span className="stage-score-den">{scoreSub}</span>
            </div>
            <div className="stage-status">{statusLabel}</div>
          </div>
        </div>
      </div>

      {weekDays.length > 0 && (
        <div className="open-week-strip" role="group" aria-label="Wochentage">
          {weekDays.map(w => {
            const isSelected = selectedDow === w.dow;
            const isToday = Boolean(w.isToday);
            const isDone = Boolean(w.done);
            const isRest = Boolean(w.isRest);
            const cls = [
              'open-week-day',
              isToday ? 'is-today' : '',
              isSelected ? 'is-selected' : '',
              isDone ? 'is-done' : '',
              isRest ? 'is-rest' : '',
            ].filter(Boolean).join(' ');

            return (
              <button
                key={w.dow}
                type="button"
                className={cls}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => onSelectDow?.(w.dow)}
              >
                <span className="owd-dow">{DE[w.dow] || ''}</span>
                <span className="owd-num num">{w.dayNum ?? ''}</span>
                <span className="owd-lbl">{w.shortLabel || ''}</span>
                <span className={`owd-dot${isDone ? ' on' : ''}`} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
