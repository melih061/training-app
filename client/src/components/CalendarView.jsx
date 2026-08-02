import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { MONTHS, fmtLong, todayISO, dayColorMap, fmtNum } from '../util.js';
import { IconChevronLeft, IconChevronRight } from './Icons.jsx';

function monthKey(d) { return d.toLocaleDateString('sv-SE').slice(0, 7); }

export default function CalendarView({ userId, plan }) {
  const [cursor, setCursor] = useState(() => new Date());
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const colorMap = dayColorMap(plan);
  const today = todayISO();

  const month = monthKey(cursor);

  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api.calendar(userId, month)
      .then(res => { if (!cancelled) setData(res); })
      .catch(e => { if (!cancelled) { setData(null); setError(e.message || 'Kalender konnte nicht geladen werden'); } });
    return () => { cancelled = true; };
  }, [userId, month]);

  const [year, mo] = month.split('-').map(Number);
  const firstOfMonth = new Date(year, mo - 1, 1);
  const firstDow = (firstOfMonth.getDay() + 6) % 7; // Monday=0
  const daysInMonth = new Date(year, mo, 0).getDate();
  const cells = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function dateKeyFor(dayNum) {
    return `${year}-${String(mo).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
  }

  const detail = selected && data?.days?.[selected];

  return (
    <div className="cal-card">
      <div className="cal-head">
        <div className="cal-title">{MONTHS[mo - 1]} {year}</div>
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={() => { setCursor(new Date(year, mo - 2, 1)); setSelected(null); }}><IconChevronLeft width={14} height={14} /></button>
          <button className="cal-nav-btn" onClick={() => { setCursor(new Date(year, mo, 1)); setSelected(null); }}><IconChevronRight width={14} height={14} /></button>
        </div>
      </div>
      {error && <div className="cal-error">{error}</div>}
      <div className="cal-dows">{['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => <div key={d} className="cal-dow">{d}</div>)}</div>
      <div className="cal-grid">
        {cells.map((num, i) => {
          if (!num) return <button key={i} className="cal-day" disabled />;
          const key = dateKeyFor(num);
          const info = data?.days?.[key];
          const isToday = key === today;
          const dotColors = (info?.dayIds || []).map(id => colorMap[id]?.color).filter(Boolean);
          return (
            <button key={i} className={`cal-day${info ? ' has-data' : ''}${key === selected ? ' selected' : ''}${isToday ? ' is-today' : ''}`}
              onClick={() => setSelected(key === selected ? null : key)}>
              <span className="cal-num">{num}</span>
              <span className="cal-dots">
                {dotColors.slice(0, 3).map((c, di) => <span key={di} className="cal-dot" style={{ background: c }} />)}
              </span>
            </button>
          );
        })}
      </div>
      {detail && (
        <div className="cal-detail">
          <div className="cal-detail-date">{fmtLong(selected)}</div>
          {detail.dayIds?.length > 0 && (
            <div className="cal-detail-row">
              {detail.dayIds.map((id, i) => <span key={i} className="cal-chip" style={{ color: colorMap[id]?.color }}>{colorMap[id]?.label || id}</span>)}
            </div>
          )}
          {detail.sets > 0 && <div className="cal-detail-row"><b>{detail.sets}</b>&nbsp;Sätze · <b>{fmtNum(Math.round(detail.volume))}</b>&nbsp;kg Volumen{detail.minutes ? ` · ${detail.minutes} Min` : ''}</div>}
          {detail.weight && <div className="cal-detail-row">Gewicht: <b>{detail.weight} kg</b></div>}
          {detail.habits && Object.keys(detail.habits).length > 0 && (
            <div className="cal-detail-row" style={{ flexWrap: 'wrap' }}>
              {Object.entries(detail.habits).filter(([, v]) => v).map(([k]) => <span key={k} className="cal-chip">{k}</span>)}
            </div>
          )}
          {!detail.sets && !detail.weight && !Object.values(detail.habits || {}).some(Boolean) && (
            <div style={{ fontFamily: 'var(--fb)', fontSize: 12, color: 'var(--t4)', fontStyle: 'italic' }}>Keine Einträge an diesem Tag.</div>
          )}
        </div>
      )}
    </div>
  );
}
