import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api } from '../api.js';
import LineChart from '../components/LineChart.jsx';
import StrengthTab from '../components/progress/StrengthTab.jsx';
import AnalysisTab from '../components/progress/AnalysisTab.jsx';
import HistoryTab from '../components/progress/HistoryTab.jsx';

const VIEWS = [
  { id: 'strength', label: 'Kraft' },
  { id: 'analysis', label: 'Analyse' },
  { id: 'history', label: 'Verlauf' },
];

export default function Progress() {
  const { userId, state, addWeight, importBackup, showToast } = useApp();
  const { user, weights, logs } = state;
  const [view, setView] = useState('strength');
  const [weightInput, setWeightInput] = useState('');
  const fileRef = useRef(null);

  const [data, setData] = useState(null);
  const [workouts, setWorkouts] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  /* `logs` changes whenever a set is logged, so the analysis refreshes as soon
     as a workout is finished — no manual reload needed. */
  useEffect(() => {
    let cancelled = false;
    setError(null);
    Promise.all([api.analytics(userId, 12), api.workouts(userId, 60)])
      .then(([a, w]) => { if (!cancelled) { setData(a); setWorkouts(w); } })
      .catch(e => { if (!cancelled) setError(e.message || 'Auswertung konnte nicht geladen werden'); });
    return () => { cancelled = true; };
  }, [userId, reloadKey, logs]);

  const submitWeight = useCallback(async () => {
    const val = +String(weightInput).replace(',', '.');
    if (!Number.isFinite(val) || val < 30 || val > 300) { showToast('Gewicht zwischen 30 und 300 kg eingeben'); return; }
    await addWeight(val);
    setWeightInput('');
  }, [weightInput, addWeight, showToast]);

  async function handleExport() {
    try {
      const blob = await api.exportBlob(userId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-backup-${user.name.toLowerCase()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      showToast('Backup exportiert', 'ok');
    } catch (e) {
      showToast(e.message || 'Export fehlgeschlagen', 'err');
    }
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await importBackup(JSON.parse(reader.result));
        setReloadKey(k => k + 1);
      } catch { showToast('Import fehlgeschlagen', 'err'); }
    };
    reader.readAsText(file);
  }

  const current = weights[0]?.kg ?? user.startWeight ?? null;
  const prev = weights[1]?.kg ?? null;
  const delta = prev !== null && current !== null ? +(current - prev).toFixed(1) : null;
  const chartData = [...weights].slice(0, 20).reverse().map(w => ({ x: w.date, y: w.kg }));
  const goalWeight = user.goalWeight;

  return (
    <section className="pane">
      <div className="sg">
        <div className="seg">
          {VIEWS.map(v => (
            <button key={v.id} className={`seg-btn${view === v.id ? ' active' : ''}`}
              onClick={() => setView(v.id)} aria-pressed={view === v.id}>
              {v.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="card card-pad empty-state">
            <div className="empty-title">Auswertung nicht verfügbar</div>
            <div className="empty-copy">{error}</div>
            <button className="data-btn primary" onClick={() => setReloadKey(k => k + 1)}>Erneut laden</button>
          </div>
        )}

        {!error && !data && (
          <div className="card card-pad empty-state"><div className="empty-copy">Auswertung wird berechnet…</div></div>
        )}

        {!error && data && view === 'strength' && <StrengthTab data={data} />}
        {!error && data && view === 'analysis' && <AnalysisTab data={data} />}
        {!error && data && workouts && view === 'history' && (
          <HistoryTab data={data} workouts={workouts} userId={userId} plan={state.plan} />
        )}

        {/* bodyweight and backup stay visible in every view */}
        <div className="sec-hdr" style={{ marginTop: 16 }}><span className="sec-title">Körpergewicht</span></div>
        <div className="weight-card">
          <div className="weight-hdr">
            <div>
              <div><span className="weight-current">{current ?? '–'}</span><span className="weight-unit">kg</span></div>
              {goalWeight && (
                <div style={{ fontFamily: 'var(--fb)', fontSize: 11, color: 'var(--t3)', marginTop: 3 }}>
                  Ziel: {goalWeight} kg{current ? ` · noch ${Math.max(0, current - goalWeight).toFixed(1)} kg` : ''}
                </div>
              )}
            </div>
            {delta !== null && (
              <div className={`weight-delta ${delta < 0 ? 'down' : 'up'}`}>{delta < 0 ? '↓' : '↑'} {Math.abs(delta)} kg</div>
            )}
          </div>
          <LineChart points={chartData} color="var(--acc)" unit="kg" />
          {chartData.length > 1 && (
            <div className="chart-cap">
              <span>Tief {Math.min(...chartData.map(p => p.y))} kg</span>
              <span>Hoch {Math.max(...chartData.map(p => p.y))} kg</span>
            </div>
          )}
          <div className="weight-log-bar">
            <input className="wl-input" type="number" inputMode="decimal" placeholder="Gewicht eintragen (kg)"
              value={weightInput} onChange={e => setWeightInput(e.target.value)} step="0.1" min="30" max="300"
              onKeyDown={e => { if (e.key === 'Enter') submitWeight(); }} aria-label="Körpergewicht in kg" />
            <button className="wl-btn" onClick={submitWeight}>Eintragen</button>
          </div>
        </div>

        <div className="data-card">
          <div className="sec-title">Daten</div>
          <div className="data-copy">
            Jeder einzelne Satz bleibt dauerhaft gespeichert — alle Auswertungen werden daraus neu
            berechnet. Sichere sie regelmäßig als JSON (auch alte v18-Backups werden erkannt).
          </div>
          <div className="data-actions">
            <button className="data-btn primary" onClick={handleExport}>Export</button>
            <button className="data-btn" onClick={() => fileRef.current?.click()}>Import</button>
            <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }}
              onChange={e => handleImportFile(e.target.files[0])} />
          </div>
        </div>
      </div>
    </section>
  );
}
