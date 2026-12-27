import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../state/AppState.jsx';
import {
  computePaceZones, computeRouteStats, exportGPX, formatDuration, formatPace,
} from '../../../shared/gps.js';
import { buildRunningPlanWeek, RUNNING_PLANS } from '../../../shared/intelligence.js';
import { isoOf, playRestChime } from '../util.js';
import { IconChevronDown, IconDownload, IconMapPin, IconPlay, IconPlus, IconTrash } from '../components/Icons.jsx';

const MAP_LAYERS = [
  { key: 'osm', label: 'Standard', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' },
  { key: 'topo', label: 'Topo', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png' },
  { key: 'sat', label: 'Satellit', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
];

const INTERVAL_PRESETS = [
  { label: '4×400 m', rounds: 4, workSec: 105, restSec: 90 },
  { label: '6×1 km', rounds: 6, workSec: 270, restSec: 120 },
  { label: '30/30', rounds: 10, workSec: 30, restSec: 30 },
  { label: 'Zone 2', rounds: 1, workSec: 2100, restSec: 0 },
];

export default function Running({ onStartGps, onViewActivity, theme = 'dark' }) {
  const { state, updateProfile, saveRoute, deleteRoute, createShoe, updateShoe, deleteShoe, showToast } = useApp();
  const activities = state.activities || [];
  const routes = state.routes || [];
  const shoes = state.shoes || [];
  const weeklyGoalKm = Number(state.user?.prefs?.uiConfig?.weeklyRunKmGoal) || 20;

  const weekRunKm = useMemo(() => {
    const now = new Date();
    const monOffset = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - monOffset);
    const monIso = isoOf(monday);
    return Math.round(
      activities.filter(a => a.date >= monIso).reduce((sum, a) => sum + (Number(a.distanceKm) || 0), 0) * 100
    ) / 100;
  }, [activities]);
  const weekRunPct = Math.min(100, Math.round((weekRunKm / Math.max(1, weeklyGoalKm)) * 100));

  // Map state
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layerGroupRef = useRef(null);
  const planLineRef = useRef(null);
  const planMarkersRef = useRef(null);
  const locMarkerRef = useRef(null);
  const [mapMode, setMapMode] = useState('overview'); // overview | plan
  const [mapLayer, setMapLayer] = useState('osm');
  const [mapExpanded, setMapExpanded] = useState(false);
  const [planPoints, setPlanPoints] = useState([]);
  const [planName, setPlanName] = useState('Meine Laufroute');
  const [targetPaceSec, setTargetPaceSec] = useState(330); // 5:30 /km

  // Interval Timer state
  const [ivRounds, setIvRounds] = useState(4);
  const [ivWorkSec, setIvWorkSec] = useState(105);
  const [ivRestSec, setIvRestSec] = useState(90);
  const [ivActive, setIvActive] = useState(false);
  const [ivPhase, setIvPhase] = useState('work'); // work | rest
  const [ivRound, setIvRound] = useState(1);
  const [ivLeft, setIvLeft] = useState(105);

  // Pace calculator state
  const [refDist, setRefDist] = useState(5);
  const [refMin, setRefMin] = useState(25);
  const [refSec, setRefSec] = useState(0);

  // Collapsible card states
  const [paceOpen, setPaceOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [selectedRunPlan, setSelectedRunPlan] = useState('5k');
  const [shoesOpen, setShoesOpen] = useState(() => (shoes?.length || 0) > 0);
  const [shoeFormOpen, setShoeFormOpen] = useState(false);
  const [shoeName, setShoeName] = useState('');
  const [shoeBrand, setShoeBrand] = useState('');
  const [shoeMaxKm, setShoeMaxKm] = useState(600);
  const [shoeInitialKm, setShoeInitialKm] = useState(0);

  const planStats = useMemo(() => computeRouteStats(planPoints), [planPoints]);
  const estPlanDurS = Math.round(planStats.distanceKm * targetPaceSec);
  const paceData = useMemo(
    () => computePaceZones(refDist, (Number(refMin) || 0) * 60 + (Number(refSec) || 0)),
    [refDist, refMin, refSec]
  );
  const runPlanSessions = useMemo(
    () => buildRunningPlanWeek(selectedRunPlan, paceData),
    [selectedRunPlan, paceData]
  );

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [50.9413, 6.9603],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });
    const baseLayer = L.tileLayer(MAP_LAYERS[0].url, { maxZoom: 19 }).addTo(map);
    const group = L.layerGroup().addTo(map);
    const pLine = L.polyline([], { color: '#FC4C02', weight: 4, dashArray: '6,6', lineJoin: 'round' }).addTo(map);
    const pMarkers = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileRef.current = baseLayer;
    layerGroupRef.current = group;
    planLineRef.current = pLine;
    planMarkersRef.current = pMarkers;

    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
      planLineRef.current = null;
      planMarkersRef.current = null;
      locMarkerRef.current = null;
    };
  }, []);

  // Swap tile layer cleanly
  useEffect(() => {
    if (!mapRef.current) return;
    const spec = MAP_LAYERS.find(l => l.key === mapLayer) || MAP_LAYERS[0];
    if (tileRef.current) mapRef.current.removeLayer(tileRef.current);
    tileRef.current = L.tileLayer(spec.url, { maxZoom: spec.key === 'topo' ? 17 : 19 }).addTo(mapRef.current);
    tileRef.current.bringToBack();
  }, [mapLayer]);

  // Resize map when fullscreen toggle changes
  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [mapExpanded]);

  // Bind click handler in Route Planner mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = e => {
      if (mapMode !== 'plan') return;
      const pt = { lat: e.latlng.lat, lon: e.latlng.lng, ele: null, ts: Date.now() };
      setPlanPoints(prev => [...prev, pt]);
    };
    map.on('click', onClick);
    return () => { map.off('click', onClick); };
  }, [mapMode]);

  // Draw saved runs & saved routes in overview mode
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    if (mapMode !== 'overview') return;

    const bounds = [];
    for (const act of activities) {
      const latlngs = (act.points || []).map(p => [p.lat, p.lon]);
      if (latlngs.length < 2) continue;
      const poly = L.polyline(latlngs, { color: '#FC4C02', weight: 3.5, opacity: 0.78 });
      poly.on('click', () => onViewActivity?.(act));
      poly.addTo(group);
      bounds.push(...latlngs);
    }
    for (const rt of routes) {
      const latlngs = (rt.points || []).map(p => [p.lat, p.lon]);
      if (latlngs.length < 2) continue;
      const poly = L.polyline(latlngs, { color: '#F5F5F7', weight: 2.5, opacity: 0.75, dashArray: '5,5' });
      poly.addTo(group);
      bounds.push(...latlngs);
    }
    if (bounds.length >= 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [24, 24], maxZoom: 15 });
    }
  }, [mapMode, activities, routes, onViewActivity]);

  // Draw active route planner line & waypoints
  useEffect(() => {
    if (!planLineRef.current || !planMarkersRef.current) return;
    planMarkersRef.current.clearLayers();
    if (mapMode !== 'plan') {
      planLineRef.current.setLatLngs([]);
      return;
    }
    const latlngs = planPoints.map(p => [p.lat, p.lon]);
    planLineRef.current.setLatLngs(latlngs);
    planPoints.forEach((p, idx) => {
      L.circleMarker([p.lat, p.lon], {
        radius: idx === 0 ? 6 : 4,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: idx === 0 ? '#FC4C02' : '#18181A',
        fillOpacity: 1,
      }).addTo(planMarkersRef.current);
    });
  }, [mapMode, planPoints]);

  // Interval timer ticker
  useEffect(() => {
    if (!ivActive) return;
    const iv = setInterval(() => {
      setIvLeft(prev => {
        if (prev > 1) return prev - 1;
        playRestChime();
        if (ivPhase === 'work') {
          if (ivRestSec > 0 && ivRound < ivRounds) {
            setIvPhase('rest');
            return ivRestSec;
          }
          if (ivRound < ivRounds) {
            setIvRound(r => r + 1);
            return ivWorkSec;
          }
          setIvActive(false);
          showToast('Intervall-Training abgeschlossen', 'ok');
          return ivWorkSec;
        }
        // Rest ended -> next work round
        setIvRound(r => r + 1);
        setIvPhase('work');
        return ivWorkSec;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [ivActive, ivPhase, ivRound, ivRounds, ivWorkSec, ivRestSec, showToast]);

  function locateMe() {
    if (!navigator.geolocation) {
      showToast('Standort wird im Browser nicht unterstützt', 'err');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const ll = [pos.coords.latitude, pos.coords.longitude];
        if (!mapRef.current) return;
        mapRef.current.setView(ll, 15);
        if (locMarkerRef.current) {
          locMarkerRef.current.setLatLng(ll);
        } else {
          locMarkerRef.current = L.circleMarker(ll, {
            radius: 6, color: '#FFFFFF', weight: 2, fillColor: '#FC4C02', fillOpacity: 1,
          }).addTo(mapRef.current);
        }
        showToast('Standort aktualisiert', 'ok');
      },
      () => showToast('Standort konnte nicht abgerufen werden', 'err'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function closeLoop() {
    if (planPoints.length < 3) return;
    setPlanPoints(prev => [...prev, { ...prev[0], ts: Date.now() }]);
  }

  async function handleSaveRoute() {
    if (planPoints.length < 2) { showToast('Tippe mindestens 2 Punkte auf der Karte an', 'err'); return; }
    const saved = await saveRoute({ name: planName.trim() || 'Laufroute', points: planPoints });
    if (saved) {
      setPlanPoints([]);
      setMapMode('overview');
    }
  }

  function exportPlannedGpx() {
    if (planPoints.length < 2) return;
    const xml = exportGPX({ title: planName, type: 'running', points: planPoints, durationS: estPlanDurS });
    const blob = new Blob([xml], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(planName || 'route').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function applyPreset(p) {
    setIvActive(false);
    setIvRounds(p.rounds);
    setIvWorkSec(p.workSec);
    setIvRestSec(p.restSec);
    setIvRound(1);
    setIvPhase('work');
    setIvLeft(p.workSec);
  }

  async function submitShoe(e) {
    e.preventDefault();
    if (!shoeName.trim()) { showToast('Schuhname eingeben', 'err'); return; }
    const ok = await createShoe({
      name: shoeName.trim(),
      brand: shoeBrand.trim(),
      maxKm: Number(shoeMaxKm) || 600,
      initialKm: Number(shoeInitialKm) || 0,
    });
    if (ok) {
      setShoeName(''); setShoeBrand(''); setShoeMaxKm(600); setShoeInitialKm(0);
      setShoeFormOpen(false);
    }
  }

  const useDarkFilter = theme !== 'light' && mapLayer === 'osm';

  return (
    <div className="desk-2">
      <div className="stack">
        {/* Interactive Map Card */}
        <section className="card" style={{ padding: 12 }}>
          <div className="card-head" style={{ marginBottom: 8 }}>
            <div className="mini-seg" role="tablist" aria-label="Kartenmodus">
              <button type="button" role="tab" aria-selected={mapMode === 'overview'} className={mapMode === 'overview' ? 'on' : ''} onClick={() => setMapMode('overview')}>
                Übersicht
              </button>
              <button type="button" role="tab" aria-selected={mapMode === 'plan'} className={mapMode === 'plan' ? 'on' : ''} onClick={() => setMapMode('plan')}>
                Route planen
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              <button type="button" className="helper-pill" style={{ minHeight: 32, padding: '0 8px' }} onClick={locateMe} aria-label="Mein Standort">
                <IconMapPin width={13} height={13} strokeWidth={2} aria-hidden="true" />
              </button>
              <button type="button" className="helper-pill" style={{ minHeight: 32, padding: '0 9px' }} onClick={() => setMapExpanded(e => !e)}>
                {mapExpanded ? 'Kleiner' : 'Groß'}
              </button>
            </div>
          </div>

          <div
            ref={mapElRef}
            className={`gps-map running-map${useDarkFilter ? ' dark' : ''}${mapExpanded ? ' expanded' : ''}`}
            aria-label="Laufkarte"
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 6, flexWrap: 'wrap' }}>
            <div className="mini-seg" role="group" aria-label="Kartenansicht">
              {MAP_LAYERS.map(l => (
                <button key={l.key} type="button" className={mapLayer === l.key ? 'on' : ''} onClick={() => setMapLayer(l.key)}>
                  {l.label}
                </button>
              ))}
            </div>
            <span className="card-meta">
              {mapMode === 'plan'
                ? 'Auf Karte tippen, um Punkte zu setzen'
                : `${activities.length} Läufe · ${routes.length} Routen`}
            </span>
          </div>

          {mapMode === 'plan' && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="gps-stats">
                <div className="gps-stat">
                  <div className="kpi-lbl">Distanz</div>
                  <div className="gps-stat-val">{planStats.distanceKm.toFixed(2).replace('.', ',')} <span className="card-meta">km</span></div>
                </div>
                <div className="gps-stat">
                  <div className="kpi-lbl">Ziel-Pace</div>
                  <div className="gps-stat-val" style={{ fontSize: 15 }}>{formatPace(targetPaceSec)}</div>
                </div>
                <div className="gps-stat">
                  <div className="kpi-lbl">Dauer ca.</div>
                  <div className="gps-stat-val">{formatDuration(estPlanDurS)}</div>
                </div>
              </div>
              <input
                className="field-input"
                placeholder="Routenname"
                value={planName}
                onChange={e => setPlanName(e.target.value)}
                aria-label="Routenname"
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button type="button" className="helper-pill" onClick={() => setTargetPaceSec(p => Math.max(180, p - 10))}>−10s Pace</button>
                <button type="button" className="helper-pill" onClick={() => setTargetPaceSec(p => Math.min(720, p + 10))}>+10s Pace</button>
                <button type="button" className="helper-pill" disabled={!planPoints.length} onClick={() => setPlanPoints(prev => prev.slice(0, -1))}>Rückgängig</button>
                <button type="button" className="helper-pill" disabled={planPoints.length < 3} onClick={closeLoop}>Runde schließen</button>
                <button type="button" className="helper-pill" disabled={!planPoints.length} onClick={() => setPlanPoints([])}>Löschen</button>
                {planPoints.length >= 2 && (
                  <button type="button" className="helper-pill" onClick={exportPlannedGpx}>
                    <IconDownload width={12} height={12} strokeWidth={2} aria-hidden="true" /> GPX
                  </button>
                )}
              </div>
              <button type="button" className="btn-primary" disabled={planPoints.length < 2} onClick={handleSaveRoute}>
                Route speichern
              </button>
            </div>
          )}

          <button type="button" className="cta-blaze" style={{ marginTop: 12 }} onClick={onStartGps}>
            <IconPlay width={14} height={14} aria-hidden="true" />
            Live-Lauf starten
          </button>
        </section>

        {/* Saved Routes List */}
        {routes.length > 0 && (
          <section className="card">
            <h2 className="card-title" style={{ marginBottom: 8 }}>Gespeicherte Routen</h2>
            <div className="stack-sm">
              {routes.map(rt => (
                <div key={rt.id} className="list-row" style={{ padding: '6px 0' }}>
                  <button
                    type="button"
                    style={{ textAlign: 'left', flex: 1 }}
                    onClick={() => {
                      setMapMode('overview');
                      const latlngs = (rt.points || []).map(p => [p.lat, p.lon]);
                      if (latlngs.length >= 2 && mapRef.current) {
                        mapRef.current.fitBounds(L.latLngBounds(latlngs), { padding: [24, 24] });
                      }
                    }}
                  >
                    <div className="row-title">{rt.name}</div>
                    <div className="card-meta">{rt.distanceKm.toFixed(2).replace('.', ',')} km · {rt.points.length} Punkte</div>
                  </button>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="helper-pill"
                      onClick={() => {
                        const xml = exportGPX({ title: rt.name, type: 'running', points: rt.points });
                        const blob = new Blob([xml], { type: 'application/gpx+xml' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url; a.download = `${rt.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.gpx`; a.click();
                        URL.revokeObjectURL(url);
                      }}
                      aria-label={`${rt.name} als GPX exportieren`}
                    >
                      <IconDownload width={13} height={13} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button type="button" className="helper-pill" onClick={() => deleteRoute(rt.id)} aria-label={`${rt.name} löschen`}>
                      <IconTrash width={13} height={13} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="stack">
        {/* Weekly Distance Goal Card */}
        <section className="card" aria-label="Lauf-Wochenziel">
          <div className="card-head" style={{ marginBottom: 6 }}>
            <h2 className="card-title">Wochenziel</h2>
            <span className="pill ok num">{weekRunPct} %</span>
          </div>
          <div className="kpi-val" style={{ fontSize: 24 }}>
            {weekRunKm.toFixed(1).replace('.', ',')}
            <span> / {weeklyGoalKm.toLocaleString('de-DE')} km</span>
          </div>
          <div className="flat-bar" style={{ marginTop: 8, marginBottom: 10 }}>
            <div className="flat-bar-fill" style={{ width: `${weekRunPct}%` }} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {[10, 15, 20, 30, 40].map(km => (
              <button
                key={km}
                type="button"
                className={`helper-pill${weeklyGoalKm === km ? ' on' : ''}`}
                style={{ minHeight: 28, fontSize: 11.5 }}
                onClick={() => updateProfile({
                  prefs: {
                    uiConfig: { ...(state.user?.prefs?.uiConfig || {}), weeklyRunKmGoal: km },
                  },
                })}
              >
                {km} km
              </button>
            ))}
          </div>
        </section>

        {/* Interval Timer */}
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Intervall-Timer</h2>
            <span className="pill muted">
              {ivActive ? (ivPhase === 'work' ? `Belastung · Runde ${ivRound}/${ivRounds}` : `Pause · Runde ${ivRound}/${ivRounds}`) : `${ivRounds} Runden`}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {INTERVAL_PRESETS.map(p => (
              <button key={p.label} type="button" className="helper-pill" onClick={() => applyPreset(p)}>
                {p.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 34, fontWeight: 700, textAlign: 'center', margin: '8px 0 6px', color: ivActive && ivPhase === 'work' ? 'var(--acc)' : 'var(--ink-1)', fontVariantNumeric: 'tabular-nums' }}>
            {formatDuration(ivLeft)}
          </div>
          {(() => {
            const phaseTotal = Math.max(1, ivPhase === 'work' ? ivWorkSec : ivRestSec);
            const phasePct = Math.min(100, Math.max(0, Math.round(((phaseTotal - ivLeft) / phaseTotal) * 100)));
            return (
              <div className="iv-prog" role="progressbar" aria-valuenow={phasePct} aria-valuemin={0} aria-valuemax={100} aria-label="Intervall-Fortschritt">
                <div className={`iv-prog-fill${ivPhase === 'rest' ? ' rest' : ''}`} style={{ width: `${ivActive ? phasePct : 0}%` }} />
              </div>
            );
          })()}
          <div className="field-row" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 10 }}>
            <label className="field">
              <span className="field-lbl">Runden</span>
              <input className="field-input" type="number" min="1" max="30" value={ivRounds} onChange={e => { const v = Math.max(1, Number(e.target.value) || 1); setIvRounds(v); setIvActive(false); }} />
            </label>
            <label className="field">
              <span className="field-lbl">Arbeit (s)</span>
              <input className="field-input" type="number" min="10" max="3600" value={ivWorkSec} onChange={e => { const v = Math.max(10, Number(e.target.value) || 30); setIvWorkSec(v); setIvLeft(v); setIvActive(false); }} />
            </label>
            <label className="field">
              <span className="field-lbl">Pause (s)</span>
              <input className="field-input" type="number" min="0" max="600" value={ivRestSec} onChange={e => { setIvRestSec(Math.max(0, Number(e.target.value) || 0)); setIvActive(false); }} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={ivActive ? 'btn-secondary' : 'btn-primary'}
              style={{ flex: 1 }}
              onClick={() => setIvActive(a => !a)}
            >
              {ivActive ? 'Pause' : 'Intervall starten'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setIvActive(false); setIvRound(1); setIvPhase('work'); setIvLeft(ivWorkSec); }}
            >
              Reset
            </button>
          </div>
        </section>

        {/* Collapsible Structured Running Plans (5K / 10K / Half Marathon) */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setPlanOpen(o => !o)}
            aria-expanded={planOpen}
          >
            <div style={{ minWidth: 0 }}>
              <div className="card-title">Laufpläne (5K · 10K · HM)</div>
              <div className="card-meta" style={{ marginTop: 2 }}>
                Strukturierte Woche mit Pace-Zonen aus deinem Rechner
              </div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: planOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>
          {planOpen && (
            <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="mini-seg" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }} role="tablist" aria-label="Laufplan wählen">
                {RUNNING_PLANS.map(rp => (
                  <button
                    key={rp.key}
                    type="button"
                    role="tab"
                    aria-selected={selectedRunPlan === rp.key}
                    className={selectedRunPlan === rp.key ? 'acc on' : ''}
                    onClick={() => setSelectedRunPlan(rp.key)}
                  >
                    {rp.label}
                  </button>
                ))}
              </div>
              {(() => {
                const meta = RUNNING_PLANS.find(p => p.key === selectedRunPlan);
                return meta ? (
                  <div className="card-meta">{meta.weeks} Wochen · {meta.weeklyKm}/Woche · {meta.focus}</div>
                ) : null;
              })()}
              <div className="stack-sm">
                {runPlanSessions.map(s => (
                  <div key={s.id} className="run-plan-row">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="row-title">{s.day} · {s.title}</div>
                      <div className="card-meta num">{s.detail} · {s.pace}</div>
                    </div>
                    {s.preset && (
                      <button
                        type="button"
                        className="helper-pill on"
                        style={{ minHeight: 30, fontSize: 11.5, flexShrink: 0 }}
                        onClick={() => {
                          applyPreset({ label: s.title, ...s.preset });
                          showToast(`In Intervall-Timer geladen: ${s.title}`, 'ok');
                        }}
                      >
                        In Timer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Collapsible Pace & Race Time Calculator */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setPaceOpen(o => !o)}
            aria-expanded={paceOpen}
          >
            <div style={{ minWidth: 0 }}>
              <div className="card-title">Pace- &amp; Wettkampf-Rechner</div>
              <div className="card-meta num" style={{ marginTop: 2 }}>
                {refDist} km · {formatDuration((Number(refMin) || 0) * 60 + (Number(refSec) || 0))} · {formatPace(((Number(refMin) || 0) * 60 + (Number(refSec) || 0)) / Math.max(0.1, refDist))}
              </div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: paceOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>
          {paceOpen && (
            <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)' }}>
              <div className="field-row" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 10 }}>
                <label className="field">
                  <span className="field-lbl">Distanz</span>
                  <select className="field-select" value={refDist} onChange={e => setRefDist(Number(e.target.value))}>
                    <option value={5}>5 km</option>
                    <option value={10}>10 km</option>
                    <option value={21.1}>Halbmarathon</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-lbl">Minuten</span>
                  <input className="field-input" type="number" min="1" max="300" value={refMin} onChange={e => setRefMin(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field-lbl">Sekunden</span>
                  <input className="field-input" type="number" min="0" max="59" value={refSec} onChange={e => setRefSec(e.target.value)} />
                </label>
              </div>
              <div className="list" style={{ marginBottom: 10 }}>
                {paceData.predictions.map(p => (
                  <div key={p.label} className="list-row" style={{ minHeight: 38, padding: '6px 12px' }}>
                    <span className="row-title">{p.label}</span>
                    <span className="card-meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <strong style={{ color: 'var(--ink-1)' }}>{formatDuration(p.timeS)}</strong> · {formatPace(p.paceS)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="card-meta" style={{ marginBottom: 6 }}>Trainingsbereiche</div>
              <div className="list">
                {paceData.zones.map(z => (
                  <div key={z.key} className="list-row" style={{ minHeight: 36, padding: '6px 12px' }}>
                    <span className="row-title">{z.label}</span>
                    <span className="card-meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatPace(z.minPaceS).replace(' /km', '')} – {formatPace(z.maxPaceS)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Collapsible Running Shoes (Gear Tracker) */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', paddingRight: 12 }}>
            <button
              type="button"
              className="acc-btn"
              style={{ flex: 1 }}
              onClick={() => setShoesOpen(o => !o)}
              aria-expanded={shoesOpen}
            >
              <div style={{ minWidth: 0 }}>
                <div className="card-title">Laufschuhe</div>
                <div className="card-meta num" style={{ marginTop: 2 }}>
                  {shoes.length === 0 ? 'Noch kein Paar angelegt' : `${shoes.length} ${shoes.length === 1 ? 'Paar' : 'Paare'} aktiv`}
                </div>
              </div>
              <IconChevronDown
                width={16} height={16} strokeWidth={2} aria-hidden="true"
                style={{ color: 'var(--ink-3)', transform: shoesOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
              />
            </button>
            <button
              type="button"
              className="helper-pill"
              style={{ minHeight: 30, fontSize: 11.5 }}
              onClick={() => { setShoesOpen(true); setShoeFormOpen(o => !o); }}
            >
              <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" /> Schuh
            </button>
          </div>
          {shoesOpen && (
            <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)' }}>
              {shoeFormOpen && (
                <form onSubmit={submitShoe} className="verify-item" style={{ marginBottom: 10 }}>
                  <div className="field-row">
                    <input className="field-input" placeholder="Modell (z. B. Pegasus 41)" value={shoeName} onChange={e => setShoeName(e.target.value)} />
                    <input className="field-input" placeholder="Marke" value={shoeBrand} onChange={e => setShoeBrand(e.target.value)} />
                  </div>
                  <div className="field-row">
                    <label className="field">
                      <span className="field-lbl">Bisherige km</span>
                      <input className="field-input" type="number" min="0" max="5000" value={shoeInitialKm} onChange={e => setShoeInitialKm(e.target.value)} />
                    </label>
                    <label className="field">
                      <span className="field-lbl">Max km</span>
                      <input className="field-input" type="number" min="100" max="3000" value={shoeMaxKm} onChange={e => setShoeMaxKm(e.target.value)} />
                    </label>
                  </div>
                  <button type="submit" className="btn-primary">Speichern</button>
                </form>
              )}
              {shoes.length === 0 ? (
                <div className="card-meta">Lege deinen Laufschuh an, um automatisch Kilometer pro Paar zu zählen.</div>
              ) : (
                <div className="stack-sm">
                  {shoes.map(s => (
                    <div key={s.id} className="verify-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <div className="row-title">
                            {s.name}{s.brand ? ` · ${s.brand}` : ''}
                            {s.isDefault && <span className="pill ok" style={{ marginLeft: 6 }}>Standard</span>}
                          </div>
                          <div className="card-meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            {s.totalKm} / {s.maxKm} km ({s.pctUsed} %)
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 5 }}>
                          {!s.isDefault && (
                            <button type="button" className="helper-pill" onClick={() => updateShoe(s.id, { isDefault: true })}>
                              Standard
                            </button>
                          )}
                          <button type="button" className="helper-pill" onClick={() => deleteShoe(s.id)} aria-label={`${s.name} löschen`}>
                            <IconTrash width={13} height={13} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <div className="flat-bar" style={{ marginTop: 2 }}>
                        <div
                          className="flat-bar-fill"
                          style={{ width: `${s.pctUsed}%`, background: s.pctUsed >= 85 ? 'var(--acc)' : 'var(--ink-2)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
