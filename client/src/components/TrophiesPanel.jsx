import { useMemo, useState } from 'react';
import {
  IconBolt,
  IconCheck,
  IconDrop,
  IconDumbbell,
  IconFlame,
  IconRun,
  IconSpark,
  IconTrophy,
} from './Icons.jsx';

const CATEGORIES = ['Alle', 'Start', 'Konstanz', 'Kraft', 'Ausdauer', 'Basics'];

const ICON_MAP = {
  bolt: IconBolt,
  trophy: IconTrophy,
  flame: IconFlame,
  dumbbell: IconDumbbell,
  run: IconRun,
  drop: IconDrop,
  spark: IconSpark,
  check: IconCheck,
};

function renderTrophyIcon(name, props) {
  const Icon = ICON_MAP[name] || IconTrophy;
  return <Icon {...props} />;
}

export default function TrophiesPanel({ trophies }) {
  const {
    items = [],
    unlockedCount = 0,
    totalCount = 0,
    nextUp = null,
  } = trophies || {};

  const [category, setCategory] = useState('Alle');

  const safeTotal = Math.max(0, Number(totalCount) || 0);
  const safeUnlocked = Math.max(0, Math.min(safeTotal || Number(unlockedCount) || 0, Number(unlockedCount) || 0));
  const summaryPct = safeTotal ? Math.round((safeUnlocked / safeTotal) * 100) : 0;

  const filtered = useMemo(() => {
    if (category === 'Alle') return items;
    return items.filter(item => item?.category === category);
  }, [items, category]);

  const nextTitle = nextUp ? (nextUp.title ?? nextUp.name ?? '') : '';
  const nextPct = nextUp ? Math.max(0, Math.min(100, Math.round(Number(nextUp.pct) || 0))) : 0;

  return (
    <section className="trophy-panel" aria-label="Trophäen">
      <div className="card trophy-summary">
        <div className="trophy-summary-ico" aria-hidden="true">
          <IconTrophy width={22} height={22} strokeWidth={1.9} />
        </div>
        <div className="trophy-summary-body">
          <div className="trophy-summary-title num">
            {safeUnlocked} / {safeTotal} Trophäen
          </div>
          <div className="trophy-summary-sub">
            {nextUp && nextTitle
              ? `Nächste: ${nextTitle} (${nextPct} %)`
              : 'Alle freigeschaltet'}
          </div>
          <div
            className="flat-bar trophy-summary-bar"
            role="progressbar"
            aria-valuenow={summaryPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Trophäen-Fortschritt"
          >
            <div className="flat-bar-fill" style={{ width: `${summaryPct}%` }} />
          </div>
        </div>
      </div>

      <div className="trophy-cats" role="tablist" aria-label="Trophäen-Kategorien">
        {CATEGORIES.map(cat => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              className={`trophy-cat${active ? ' active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length > 0 ? (
        <div className="trophy-grid">
          {filtered.map((item, idx) => {
            const isUnlocked = Boolean(item?.unlocked);
            const itemPct = Math.max(
              0,
              Math.min(100, Math.round(Number(item?.pct ?? (isUnlocked ? 100 : 0)) || 0)),
            );
            const title = item?.title ?? item?.name ?? '';
            const desc = item?.description ?? item?.desc ?? '';
            const progressLabel = item?.progressLabel ?? '';

            return (
              <article
                key={item?.id ?? `${title}-${idx}`}
                className={`trophy-card ${isUnlocked ? 'unlocked' : 'locked'}`}
              >
                <div className="trophy-card-top">
                  <div className="trophy-ico" aria-hidden="true">
                    {renderTrophyIcon(item?.icon, { width: 18, height: 18, strokeWidth: 1.9 })}
                  </div>
                  <span className={`trophy-status num ${isUnlocked ? 'unlocked' : 'locked'}`}>
                    {isUnlocked ? 'Erreicht' : `${itemPct} %`}
                  </span>
                </div>

                <div className="trophy-title">{title}</div>
                {desc && <div className="trophy-desc">{desc}</div>}

                <div className="trophy-progress">
                  <div
                    className="trophy-bar"
                    role="progressbar"
                    aria-valuenow={itemPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={title ? `${title} Fortschritt` : 'Fortschritt'}
                  >
                    <div className="trophy-bar-fill" style={{ width: `${itemPct}%` }} />
                  </div>
                  {progressLabel && (
                    <div className="trophy-prog-lbl num">{progressLabel}</div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="trophy-empty">
          Keine Trophäen in dieser Kategorie.
        </div>
      )}
    </section>
  );
}
