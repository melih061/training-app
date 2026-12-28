import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api, IS_LOCAL } from '../api.js';
import { computeWeightTrend } from '../../../shared/report.js';
import { computeRunningPRs, formatDuration, formatPace } from '../../../shared/gps.js';
import { weekStart } from '../../../shared/analytics.js';
import { computeTrophies } from '../../../shared/trophies.js';
import LineChart from '../components/LineChart.jsx';
import StrengthTab from '../components/progress/StrengthTab.jsx';
import AnalysisTab from '../components/progress/AnalysisTab.jsx';
import HistoryTab from '../components/progress/HistoryTab.jsx';
import TrophiesPanel from '../components/TrophiesPanel.jsx';
import Science from './Science.jsx';
import { IconChevronDown, IconKey, IconRun, IconTrash } from '../components/Icons.jsx';

const BACKUP_TS_KEY = 'ta_last_backup_ts';

export default function Progress({ sub: subProp, setSub: setSubProp, trophies: trophiesProp, onOpenGpsNew, onOpenMapTab, onViewActivity }) {
  const { state, userId, addWeight, addMeasurement, deleteActivity, importBackup, updateProfile, showToast } = useApp();
  const [localSub, setLocalSub] = useState('Kraft');
  const sub = subProp ?? localSub;
  const setSub = setSubProp ?? setLocalSub;
  const computedTrophies = useMemo(() => {
    if (trophiesProp) return trophiesProp;
    if (!state) return { items: [], unlockedCount: 0, totalCount: 12, nextUp: null };
    return computeTrophies({
      logs: state.logs, sessions: state.sessions, activities: state.activities,
      habits: state.habits, streak: state.streak, prs: state.prs,
      plan: state.plan, week: state.week, dailyToday: state.dailyToday, user: state.user,
    });
  }, [trophiesProp, state]);
  const trophies = trophiesProp || computedTrophies;
  const [weeks, setWeeks] = useState(4);
  const [analytics, setAnalytics] = useState(null);
  const [workouts, setWorkouts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [waistOpen, setWaistOpen] = useState(false);
  const [lastBackupTs, setLastBackupTs] = useState(() => Number(localStorage.getItem(BACKUP_TS_KEY)) || 0);
  const [tokens, setTokens] = useState([]);
  const [newTokenName, setNewTokenName] = useState('Hermes Coach');
  const [createdToken, setCreatedToken] = useState(null);
  const [dataOpen, setDataOpen] = useState(false);
  const fileRef = useRef(null);

  const user = state.user;
  const prefs = user.prefs || {};
  const hideWeight = Boolean(prefs.hideWeight);
  const deloadWeeks = Array.isArray(prefs.deloadWeeks) ? prefs.deloadWeeks : [];
  const curWeek = weekStart(state.today);
  const isDeloadThisWeek = deloadWeeks.includes(curWeek);

  async function loadReports() {
    setLoading(true);
    try {
      const [a, w] = await Promise.all([api.analytics(userId, weeks), api.workouts(userId, 60)]);
      setAnalytics(a);
      setWorkouts(w);
    } catch (e) {
      showToast(e.message || 'Auswertung konnte nicht geladen werden', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, weeks, state.logs, state.weights, state.measurements, state.sessions, user.prefs]);

  async function saveWeight(e) {
    e.preventDefault();
    const v = Number(String(weightInput).replace(',', '.'));
    if (!Number.isFinite(v) || v < 30 || v > 300) {
      showToast('Gewicht zwischen 30 und 300 kg eingeben', 'err');
      return;
    }
    const ok = await addWeight(v);
    if (ok) setWeightInput('');
  }

  async function saveWaist(e) {
    e.preventDefault();
    const v = Number(String(waistInput).replace(',', '.'));
    if (!Number.isFinite(v) || v < 40 || v > 200) {
      showToast('Taillenumfang zwischen 40 und 200 cm eingeben', 'err');
      return;
    }
    const ok = await addMeasurement(v);
    if (ok) setWaistInput('');
  }

  async function toggleDeload() {
    const next = isDeloadThisWeek
      ? deloadWeeks.filter(w => w !== curWeek)
      : [...deloadWeeks, curWeek];
    await updateProfile({ prefs: { deloadWeeks: next } });
  }

  async function handleExport() {
    try {
      const blob = await api.exportBlob(userId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-backup-${user.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'profil'}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const nowTs = Date.now();
      try { localStorage.setItem(BACKUP_TS_KEY, String(nowTs)); } catch { /* quota */ }
      setLastBackupTs(nowTs);
      showToast('JSON-Backup heruntergeladen', 'ok');
    } catch (e) {
      showToast(e.message || 'Export fehlgeschlagen', 'err');
    }
  }

  async function handleExportCsv() {
    try {
      const blob = await api.exportCsvBlob(userId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `training-logs-${user.name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'profil'}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('CSV-Export heruntergeladen', 'ok');
    } catch (e) {
      showToast(e.message || 'CSV-Export fehlgeschlagen', 'err');
    }
  }

  function handleImport(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow selecting the same file again after fixing
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => showToast('Datei konnte nicht gelesen werden', 'err');
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        await importBackup(parsed);
      } catch {
        showToast('Ungültige JSON-Backup-Datei', 'err');
      }
    };
    reader.readAsText(file);
  }

  const trend = computeWeightTrend(state.weights || []);
  const current = trend.current;
  const goal = user.goalWeight;
  const remaining = current !== null && goal !== null ? Math.abs(current - goal) : null;
  const delta = trend.trendDelta;

  // Goal-aware neutral badge: green only when moving toward goal; never punish weight gain!
  let deltaClass = 'muted';
  if (delta !== null && delta !== 0 && goal !== null && current !== null) {
    const towardGoal = (goal < current && delta < 0) || (goal > current && delta > 0);
    deltaClass = towardGoal ? 'ok' : 'muted';
  }

  const weightPoints = trend.points.map(p => ({ x: p.date, y: p.kg }));
  const trendPoints = trend.points.map(p => ({ x: p.date, y: p.avg7d }));

  const meas = [...(state.measurements || [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const waistPoints = meas.map(m => ({ x: m.date, y: m.waistCm }));
  const curWaist = meas.length ? meas[meas.length - 1].waistCm : null;
  const waistDelta = meas.length >= 2 ? Math.round((curWaist - meas[0].waistCm) * 10) / 10 : null;
  const totalLoggedSets = analytics?.totals?.sets ?? 0;
  const backupDue = totalLoggedSets >= 10 && (!lastBackupTs || (Date.now() - lastBackupTs) > 30 * 86400000);

  const showTimeBar = ['Kraft', 'Analyse', 'Verlauf'].includes(sub);

  return (
    <div className="stack">
      {/* Sub-navigation + contextual Timeframe */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="seg seg-scroll" role="tablist" aria-label="Fortschritt-Bereiche">
          {['Kraft', 'Läufe', 'Trophäen', 'Analyse', 'Verlauf', 'Wissen'].map(t => (
            <button key={t} role="tab" aria-selected={sub === t}
              className={`seg-btn${sub === t ? ' active' : ''}`} onClick={() => setSub(t)}>
              {t}
            </button>
          ))}
        </div>
        {showTimeBar && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="mini-seg" role="group" aria-label="Zeitraum">
              {[
                { w: 1, lbl: '1 Wo.' },
                { w: 4, lbl: '1 Mon.' },
                { w: 12, lbl: '3 Mon.' },
                { w: 24, lbl: '6 Mon.' },
              ].map(p => (
                <button key={p.w} className={weeks === p.w ? 'on' : ''} onClick={() => setWeeks(p.w)}>{p.lbl}</button>
              ))}
            </div>
            <button
              className={`pill ${isDeloadThisWeek ? 'warn' : 'muted'}`}
              style={{ minHeight: 36, padding: '0 10px' }}
              onClick={toggleDeload}
              aria-pressed={isDeloadThisWeek}
            >
              {isDeloadThisWeek ? 'Deload aktiv (diese Woche)' : 'Deload-Woche markieren'}
            </button>
          </div>
        )}
      </div>

      {/* Contextual Bodyweight & Waist Card — shown inside Analyse sub-tab */}
      {sub === 'Analyse' && !hideWeight && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Körpergewicht</h2>
              <div className="card-meta">
                {goal !== null && current !== null
                  ? (remaining < 0.2 ? `Ziel ${goal} kg erreicht` : `Ziel ${goal} kg · noch ${remaining.toFixed(1)} kg`)
                  : goal !== null ? `Ziel: ${goal} kg` : '7-Tage-Trend glättet tägliche Schwankungen'}
              </div>
            </div>
            {delta !== null && (
              <span className={`pill ${deltaClass} num`}>
                {delta === 0 ? '±0,0 kg' : `${delta > 0 ? '+' : ''}${delta} kg`}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
            <div className="tile-val" style={{ color: 'var(--ink-1)' }}>
              {current !== null ? current : '—'}
              {current !== null && <span className="tile-unit">kg</span>}
            </div>
            {trend.avg7d !== null && (
              <span className="card-meta num">Ø 7 Tage: <strong style={{ color: 'var(--ink-2)' }}>{trend.avg7d} kg</strong></span>
            )}
          </div>

          <LineChart points={weightPoints} trendPoints={trendPoints} color="var(--acc)" unit=" kg" height={112} />

          <form className="wl-form" onSubmit={saveWeight}>
            <input
              className="field-input"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="30"
              max="300"
              placeholder="Heutiges Gewicht (kg)…"
              aria-label="Heutiges Körpergewicht in kg"
              value={weightInput}
              onChange={e => setWeightInput(e.target.value)}
            />
            <button className="btn-primary" type="submit" style={{ width: 'auto', minWidth: 104 }}>Eintragen</button>
          </form>

          {/* Progressive-disclosure Waist Circumference (Body Recomp Tracker) */}
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
            <div className="card-head" style={{ marginBottom: waistOpen || meas.length > 0 ? 6 : 0 }}>
              <div>
                <span className="card-title">Taillenumfang</span>
                {curWaist !== null && (
                  <span className="card-meta num" style={{ marginLeft: 8 }}>
                    <strong style={{ color: 'var(--ink-1)' }}>{curWaist} cm</strong>
                    {waistDelta !== null && ` (${waistDelta > 0 ? '+' : ''}${waistDelta} cm)`}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="sec-action"
                style={{ minHeight: 34 }}
                onClick={() => setWaistOpen(o => !o)}
              >
                {waistOpen ? 'Fertig' : curWaist !== null ? '+ Messen' : 'Optional erfassen'}
              </button>
            </div>
            {meas.length >= 2 && (
              <LineChart points={waistPoints} color="var(--ink-2)" unit=" cm" height={84} />
            )}
            {waistOpen && (
              <form className="wl-form" onSubmit={saveWaist}>
                <input
                  className="field-input"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  min="40"
                  max="200"
                  placeholder="Taillenumfang (cm)…"
                  aria-label="Taillenumfang in cm"
                  value={waistInput}
                  onChange={e => setWaistInput(e.target.value)}
                />
                <button className="btn-secondary" type="submit" style={{ minWidth: 104 }}>Speichern</button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Active Sub-Tab */}
      {sub === 'Läufe' && (() => {
        const acts = state.activities || [];
        const prs = computeRunningPRs(acts);
        const shoeMap = new Map((state.shoes || []).map(s => [s.id, s.name]));
        return (
          <section className="stack-sm">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <h2 className="sec-h2">Läufe &amp; Bestzeiten</h2>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn-secondary" style={{ minHeight: 38, padding: '0 12px', fontSize: 12.5 }} onClick={onOpenMapTab}>
                  Karte öffnen
                </button>
                <button type="button" className="btn-primary" style={{ width: 'auto', minHeight: 38, padding: '0 12px', fontSize: 12.5 }} onClick={onOpenGpsNew}>
                  <IconRun width={14} height={14} strokeWidth={2} aria-hidden="true" />
                  Neuer Lauf
                </button>
              </div>
            </div>

            {acts.length > 0 && (
              <div className="card">
                <div className="kpi-grid" style={{ marginTop: 0 }}>
                  <div className="kpi-item">
                    <div className="kpi-lbl">Gesamt</div>
                    <div className="kpi-val" style={{ fontSize: 18 }}>{prs.totalKm.toFixed(1).replace('.', ',')}<span> km</span></div>
                  </div>
                  <div className="kpi-item">
                    <div className="kpi-lbl">Längster</div>
                    <div className="kpi-val" style={{ fontSize: 18 }}>{prs.longestKm.toFixed(2).replace('.', ',')}<span> km</span></div>
                  </div>
                  <div className="kpi-item">
                    <div className="kpi-lbl">Beste Pace</div>
                    <div className="kpi-val" style={{ fontSize: 15 }}>{formatPace(prs.bestPaceS)}</div>
                  </div>
                </div>
              </div>
            )}

            {acts.length === 0 ? (
              <div className="card card-meta">
                Noch keine GPS-Läufe gespeichert. Starte einen Live-Lauf, teste die 5-km-Demo-Route oder plane eine Strecke auf der Karte.
              </div>
            ) : (
              acts.map(act => (
                <div key={act.id} className="run-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      style={{ textAlign: 'left', flex: 1 }}
                      onClick={async () => {
                        try {
                          const detail = await api.activityDetail(userId, act.id);
                          onViewActivity?.(detail);
                        } catch {
                          onViewActivity?.(act);
                        }
                      }}
                    >
                      <div className="ath-kicker">
                        {act.date} · {act.workoutType || act.type}
                        {act.shoeId && shoeMap.get(act.shoeId) ? ` · ${shoeMap.get(act.shoeId)}` : ''}
                        {act.rpe ? ` · RPE ${act.rpe}` : ''}
                      </div>
                      <div className="row-title" style={{ marginTop: 2 }}>{act.title}</div>
                    </button>
                    <button
                      type="button"
                      className="helper-pill"
                      style={{ padding: '0 8px' }}
                      aria-label={`${act.title} löschen`}
                      onClick={() => deleteActivity(act.id)}
                    >
                      <IconTrash width={14} height={14} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="kpi-grid" style={{ marginTop: 2 }}>
                    <div>
                      <div className="kpi-lbl">Distanz</div>
                      <div className="kpi-val" style={{ fontSize: 17 }}>{Number(act.distanceKm || 0).toFixed(2).replace('.', ',')}<span> km</span></div>
                    </div>
                    <div>
                      <div className="kpi-lbl">Pace</div>
                      <div className="kpi-val" style={{ fontSize: 15 }}>{formatPace(act.avgPaceS)}</div>
                    </div>
                    <div>
                      <div className="kpi-lbl">Zeit</div>
                      <div className="kpi-val" style={{ fontSize: 17 }}>{formatDuration(act.durationS)}</div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>
        );
      })()}

      {sub === 'Trophäen' && <TrophiesPanel trophies={trophies} />}

      {sub === 'Wissen' && <Science />}

      {['Kraft', 'Analyse', 'Verlauf'].includes(sub) && (
        loading && !analytics ? (
          <div className="card card-meta">Auswertung wird berechnet…</div>
        ) : (
          <>
            {sub === 'Kraft' && <StrengthTab data={analytics} />}
            {sub === 'Analyse' && <AnalysisTab data={analytics} />}
            {sub === 'Verlauf' && <HistoryTab data={analytics} workouts={workouts} userId={userId} plan={state.plan} />}
          </>
        )
      )}

      {/* Combined Collapsible Footer: Data Backup & API */}
      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <button
          type="button"
          className="acc-btn"
          onClick={() => setDataOpen(o => !o)}
          aria-expanded={dataOpen}
        >
          <div style={{ minWidth: 0 }}>
            <div className="card-title">Daten, Backup &amp; API</div>
            <div className="card-meta" style={{ marginTop: 2 }}>
              JSON/CSV-Export, Import{!IS_LOCAL ? ` · Hermes ${state.hermesConfigured ? 'verbunden' : 'Token bereit'}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {backupDue && <span className="pill warn">Backup fällig</span>}
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: dataOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}
            />
          </div>
        </button>

        {dataOpen && (
          <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div className="card-title" style={{ marginBottom: 4 }}>Backup &amp; Portabilität</div>
              <p className="card-meta" style={{ marginBottom: 10 }}>
                JSON sichert das komplette Profil (inkl. Plan, Gewichte, Maße &amp; Ernährung). CSV exportiert alle Sätze für Excel / Numbers.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn-secondary" style={{ flex: 1 }} onClick={handleExport}>JSON-Backup</button>
                <button className="btn-secondary" style={{ flex: 1 }} onClick={handleExportCsv}>CSV (Excel)</button>
                <button className="btn-secondary" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>Importieren</button>
                <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImport} />
                {IS_LOCAL && (
                  <button className="btn-danger" onClick={async () => { await api.resetLocalData(); window.location.reload(); }}>
                    Zurücksetzen
                  </button>
                )}
              </div>
            </div>

            {!IS_LOCAL && (
              <div style={{ paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <div className="card-head" style={{ marginBottom: 6 }}>
                  <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <IconKey width={14} height={14} strokeWidth={2} aria-hidden="true" />
                    Hermes &amp; API-Schnittstelle
                  </h2>
                  <span className={`pill ${state.hermesConfigured ? 'ok' : 'muted'}`}>
                    {state.hermesConfigured ? 'Verbunden' : 'Token bereit'}
                  </span>
                </div>
                <p className="card-meta" style={{ marginBottom: 8 }}>
                  Endpunkt für deine Agenten: <code className="num">/api/users/{userId}/coach-context</code> (Bearer-Token isoliert auf dein Profil).
                </p>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <input
                    className="field-input"
                    style={{ flex: 1, minHeight: 40 }}
                    value={newTokenName}
                    onChange={e => setNewTokenName(e.target.value)}
                    placeholder="Token-Name (z. B. Hermes)"
                    aria-label="API-Token Name"
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 40 }}
                    onClick={async () => {
                      try {
                        const res = await api.createToken(userId, newTokenName);
                        setCreatedToken(res.token);
                        const list = await api.tokens(userId);
                        setTokens(list);
                        showToast('Bearer-Token erstellt — jetzt kopieren', 'ok');
                      } catch (e) { showToast(e.message || 'Fehler', 'err'); }
                    }}
                  >
                    Erstellen
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 40 }}
                    onClick={async () => {
                      try { setTokens(await api.tokens(userId)); }
                      catch (e) { showToast(e.message || 'Fehler', 'err'); }
                    }}
                  >
                    Laden
                  </button>
                </div>
                {createdToken && (
                  <div className="verify-item" style={{ borderColor: 'var(--acc-brd)', marginBottom: 8 }}>
                    <div className="ath-kicker">Einmalig sichtbar — sicher speichern</div>
                    <code className="num" style={{ fontSize: 11.5, wordBreak: 'break-all', color: 'var(--ink-1)' }}>{createdToken}</code>
                  </div>
                )}
                {tokens.length > 0 && (
                  <div className="stack-sm">
                    {tokens.map(t => (
                      <div key={t.id} className="list-row" style={{ padding: '6px 0' }}>
                        <div>
                          <div className="row-title">{t.name}</div>
                          <div className="card-meta num">{t.prefix}…</div>
                        </div>
                        <button
                          type="button"
                          className="helper-pill"
                          onClick={async () => {
                            await api.revokeToken(userId, t.id);
                            setTokens(prev => prev.filter(x => x.id !== t.id));
                            showToast('Token widerrufen');
                          }}
                        >
                          Widerrufen
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
