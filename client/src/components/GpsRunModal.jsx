import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  buildDemoRoute, computeCurrentPace, computeRouteStats, exportGPX, formatDuration, formatPace, haversineMeters, parseGPX,
} from '../../../shared/gps.js';
import LineChart from './LineChart.jsx';
import { IconDownload, IconMapPin, IconPlay, IconUpload, IconX } from './Icons.jsx';

const MAP_LAYERS = [
  { key: 'osm', label: 'Standard', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' },
  { key: 'topo', label: 'Topo', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png' },
  { key: 'sat', label: 'Satellit', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
];

export default function GpsRunModal({ open, onClose, onSave, initialActivity = null, shoes = [], theme = 'dark' }) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const lineRef = useRef(null);
  const markerRef = useRef(null);
  const watchRef = useRef(null);
  const demoIvRef = useRef(null);
  const timerIvRef = useRef(null);
  const fileRef = useRef(null);
  const pausedRef = useRef(false);
  const lastKmAnnouncedRef = useRef(0);

  const defaultShoeId = shoes.find(s => s.isDefault)?.id ?? shoes[0]?.id ?? '';

  const [mode, setMode] = useState(initialActivity ? 'view' : 'ready'); // ready | live | demo | paused | view
  const [mapLayer, setMapLayer] = useState('osm');
  const [title, setTitle] = useState(initialActivity?.title || 'Abendlauf');
  const [actType, setActType] = useState(initialActivity?.type || 'run');
  const [workoutType, setWorkoutType] = useState(initialActivity?.workoutType || 'locker');
  const [shoeId, setShoeId] = useState(initialActivity?.shoeId ?? defaultShoeId);
  const [rpe, setRpe] = useState(initialActivity?.rpe ?? '');
  const [notes, setNotes] = useState(initialActivity?.notes || '');
  const [autoPause, setAutoPause] = useState(true);
  const [audioCues, setAudioCues] = useState(false);
  const [points, setPoints] = useState(initialActivity?.points || []);
  const [elapsedS, setElapsedS] = useState(initialActivity?.durationS || 0);
  const [paused, setPaused] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialActivity ? 'view' : 'ready');
    setTitle(initialActivity?.title || 'Abendlauf');
    setActType(initialActivity?.type || 'run');
    setWorkoutType(initialActivity?.workoutType || 'locker');
    setShoeId(initialActivity?.shoeId ?? (shoes.find(s => s.isDefault)?.id ?? shoes[0]?.id ?? ''));
    setRpe(initialActivity?.rpe ?? '');
    setNotes(initialActivity?.notes || '');
    setPoints(initialActivity?.points || []);
    setElapsedS(initialActivity?.durationS || 0);
    setGpsStatus('');
    pausedRef.current = false;
    setPaused(false);
    lastKmAnnouncedRef.current = 0;
  }, [open, initialActivity, shoes]);

  useEffect(() => {
    if (!open || !mapElRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [50.9413, 6.9603],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });
    const base = L.tileLayer(MAP_LAYERS[0].url, { maxZoom: 19 }).addTo(map);
    const poly = L.polyline([], { color: '#FC4C02', weight: 4, opacity: 0.95, lineJoin: 'round' }).addTo(map);
    const marker = L.circleMarker([50.9413, 6.9603], {
      radius: 6, color: '#FFFFFF', weight: 2, fillColor: '#FC4C02', fillOpacity: 1,
    });

    mapRef.current = map;
    tileRef.current = base;
    lineRef.current = poly;
    markerRef.current = marker;

    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      stopTracking();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      lineRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!mapRef.current) return;
    const spec = MAP_LAYERS.find(l => l.key === mapLayer) || MAP_LAYERS[0];
    if (tileRef.current) mapRef.current.removeLayer(tileRef.current);
    tileRef.current = L.tileLayer(spec.url, { maxZoom: spec.key === 'topo' ? 17 : 19 }).addTo(mapRef.current);
    tileRef.current.bringToBack();
  }, [mapLayer]);

  useEffect(() => {
    if (!mapRef.current || !lineRef.current) return;
    const latlngs = points.map(p => [p.lat, p.lon]);
    lineRef.current.setLatLngs(latlngs);
    if (latlngs.length > 0) {
      const last = latlngs[latlngs.length - 1];
      markerRef.current.setLatLng(last).addTo(mapRef.current);
      if (latlngs.length >= 2) {
        mapRef.current.fitBounds(lineRef.current.getBounds(), { padding: [24, 24], maxZoom: 16 });
      } else {
        mapRef.current.setView(last, 16);
      }
    }
  }, [points]);

  const stats = useMemo(() => computeRouteStats(points, { durationS: elapsedS }), [points, elapsedS]);
  const currentPaceS = useMemo(() => computeCurrentPace(points, 20), [points]);
  const elevPoints = useMemo(
    () => points.map((p, i) => (p.ele !== null && p.ele !== undefined ? { x: `${i}`, y: p.ele } : null)).filter(Boolean),
    [points]
  );

  // Audio km cue (German Web Speech API)
  useEffect(() => {
    if (!audioCues || (mode !== 'live' && mode !== 'demo')) return;
    const wholeKm = Math.floor(stats.distanceKm);
    if (wholeKm > lastKmAnnouncedRef.current && wholeKm >= 1) {
      lastKmAnnouncedRef.current = wholeKm;
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const msg = new SpeechSynthesisUtterance(
            `Kilometer ${wholeKm}. Pace ${formatPace(stats.avgPaceS).replace(' /km', ' pro Kilometer')}.`
          );
          msg.lang = 'de-DE';
          window.speechSynthesis.speak(msg);
        }
      } catch { /* ignore unsupported speech */ }
    }
  }, [audioCues, mode, stats.distanceKm, stats.avgPaceS]);

  function stopTracking() {
    if (watchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }
    if (demoIvRef.current) { clearInterval(demoIvRef.current); demoIvRef.current = null; }
    if (timerIvRef.current) { clearInterval(timerIvRef.current); timerIvRef.current = null; }
  }

  function startLiveGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('GPS wird in diesem Browser nicht unterstützt — nutze die Demo-Route oder GPX-Import.');
      return;
    }
    stopTracking();
    pausedRef.current = false;
    setPaused(false);
    lastKmAnnouncedRef.current = 0;
    setPoints([]);
    setElapsedS(0);
    setMode('live');
    setGpsStatus('Suche GPS-Signal…');
    timerIvRef.current = setInterval(() => {
      if (!pausedRef.current) setElapsedS(s => s + 1);
    }, 1000);

    watchRef.current = navigator.geolocation.watchPosition(
      pos => {
        if (pausedRef.current) return;
        setGpsStatus(`GPS aktiv · ±${Math.round(pos.coords.accuracy)} m`);
        const pt = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          ele: Number.isFinite(pos.coords.altitude) ? pos.coords.altitude : null,
          ts: pos.timestamp || Date.now(),
        };
        setPoints(prev => {
          if (autoPause && prev.length > 0) {
            const last = prev[prev.length - 1];
            const distM = haversineMeters(last.lat, last.lon, pt.lat, pt.lon);
            const dtS = Math.max(1, (pt.ts - last.ts) / 1000);
            if (distM / dtS < 0.4) return prev; // stationary (< 1.4 km/h)
          }
          return [...prev, pt];
        });
      },
      err => {
        setGpsStatus(`GPS-Hinweis: ${err.message || 'Standort verweigert'}. Nutze alternativ Demo-Route oder GPX.`);
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  }

  function togglePause() {
    if (mode === 'live' || mode === 'demo') {
      const next = !pausedRef.current;
      pausedRef.current = next;
      setPaused(next);
      setGpsStatus(next ? 'Pausiert' : 'Aufzeichnung aktiv');
    } else if (mode === 'paused') {
      pausedRef.current = false;
      setPaused(false);
      setMode('live');
      setGpsStatus('Fortgesetzt');
    }
  }

  function startDemoRun() {
    stopTracking();
    pausedRef.current = false;
    setPaused(false);
    lastKmAnnouncedRef.current = 0;
    const demo = buildDemoRoute(Date.now() - 1000);
    let idx = 2;
    setTitle('Rhein-Runde (Demo)');
    setPoints(demo.slice(0, idx));
    setElapsedS(Math.round((demo[idx - 1].ts - demo[0].ts) / 1000));
    setMode('demo');
    setGpsStatus('Demo-Route läuft (Köln Rheinpromenade)');

    demoIvRef.current = setInterval(() => {
      if (pausedRef.current) return;
      idx += 3;
      if (idx >= demo.length) {
        setPoints(demo);
        setElapsedS(Math.round((demo[demo.length - 1].ts - demo[0].ts) / 1000));
        stopTracking();
        setMode('paused');
        setGpsStatus('Demo-Route abgeschlossen — bereit zum Speichern');
        return;
      }
      setPoints(demo.slice(0, idx));
      setElapsedS(Math.round((demo[idx - 1].ts - demo[0].ts) / 1000));
    }, 280);
  }

  function finishAndPause() {
    stopTracking();
    setMode('paused');
    setGpsStatus('Aufzeichnung gestoppt — bereit zum Speichern');
  }

  async function handleImportGpx(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGPX(text);
      stopTracking();
      setTitle(parsed.name || 'GPX-Lauf');
      setPoints(parsed.points);
      const st = computeRouteStats(parsed.points);
      setElapsedS(st.durationS);
      setMode('paused');
      setGpsStatus(`${parsed.points.length} GPS-Punkte aus GPX importiert`);
    } catch (err) {
      setGpsStatus(err.message || 'GPX konnte nicht gelesen werden');
    }
  }

  function handleExportGpx() {
    if (points.length < 2) return;
    const xml = exportGPX({ title, type: actType, points: stats.points, durationS: stats.durationS });
    const blob = new Blob([xml], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'lauf').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSave() {
    if (points.length < 2 && elapsedS < 30) {
      setGpsStatus('Mindestens 2 GPS-Punkte oder 30 Sekunden Dauer aufzeichnen');
      return;
    }
    setSaving(true);
    try {
      const saved = await onSave({
        title: title.trim() || 'Lauf',
        type: actType,
        workoutType,
        shoeId: shoeId ? Number(shoeId) : null,
        rpe: rpe !== '' ? Number(rpe) : null,
        notes: notes.trim(),
        points,
        durationS: elapsedS,
      });
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const isRecording = mode === 'live' || mode === 'demo';
  const useDarkFilter = theme !== 'light' && mapLayer === 'osm';

  useEffect(() => {
    if (!open) return;
    const onKey = e => {
      if (e.key === 'Escape' && !isRecording) {
        stopTracking();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isRecording]);

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget && !isRecording) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Lauf aufzeichnen">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">{mode === 'view' ? (initialActivity?.title || 'Strecke') : 'Lauf aufzeichnen'}</h2>
          </div>
          <button type="button" className="sheet-close" onClick={() => { stopTracking(); onClose(); }} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div ref={mapElRef} className={`gps-map${useDarkFilter ? ' dark' : ''}`} aria-label="Interaktive Laufkarte" />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div className="mini-seg" role="group" aria-label="Kartenansicht">
              {MAP_LAYERS.map(l => (
                <button key={l.key} type="button" className={mapLayer === l.key ? 'on' : ''} onClick={() => setMapLayer(l.key)}>
                  {l.label}
                </button>
              ))}
            </div>
            {mode !== 'view' && (
              <div style={{ display: 'flex', gap: 5 }}>
                <button type="button" className={`helper-pill${autoPause ? ' on' : ''}`} style={{ minHeight: 30, fontSize: 11 }} onClick={() => setAutoPause(v => !v)}>
                  Auto-Pause
                </button>
                <button type="button" className={`helper-pill${audioCues ? ' on' : ''}`} style={{ minHeight: 30, fontSize: 11 }} onClick={() => setAudioCues(v => !v)}>
                  Audio/km
                </button>
              </div>
            )}
          </div>

          <div className="gps-stats" style={{ gridTemplateColumns: isRecording ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)' }}>
            <div className="gps-stat">
              <div className="kpi-lbl">Distanz</div>
              <div className="gps-stat-val">{stats.distanceKm.toFixed(2).replace('.', ',')} <span className="card-meta">km</span></div>
            </div>
            <div className="gps-stat">
              <div className="kpi-lbl">{isRecording ? 'Aktuelle Pace' : 'Ø Pace'}</div>
              <div className="gps-stat-val" style={{ fontSize: 16 }}>
                {formatPace(isRecording ? (currentPaceS ?? stats.avgPaceS) : stats.avgPaceS)}
              </div>
            </div>
            <div className="gps-stat">
              <div className="kpi-lbl">Zeit</div>
              <div className="gps-stat-val">{formatDuration(stats.durationS)}</div>
            </div>
            {isRecording && (
              <div className="gps-stat">
                <div className="kpi-lbl">Höhenmeter</div>
                <div className="gps-stat-val">+{stats.elevGainM} <span className="card-meta">m</span></div>
              </div>
            )}
          </div>

          {gpsStatus && <div className="card-meta">{gpsStatus}</div>}

          {elevPoints.length >= 4 && mode === 'view' && (
            <div>
              <div className="card-meta" style={{ marginBottom: 4 }}>Höhenprofil (+{stats.elevGainM} m)</div>
              <LineChart points={elevPoints} color="var(--acc)" unit=" m" height={78} />
            </div>
          )}

          {stats.splits.length > 0 && (
            <div>
              <div className="card-meta" style={{ marginBottom: 6 }}>Kilometer-Splits</div>
              <div className="splits-list">
                {stats.splits.map(sp => (
                  <span key={sp.km} className="split-chip">KM {sp.km}: {formatPace(sp.paceSec)}</span>
                ))}
              </div>
            </div>
          )}

          {mode !== 'view' && (
            <>
              <div className="field-row">
                <label className="field">
                  <span className="field-lbl">Titel</span>
                  <input className="field-input" value={title} maxLength={80} onChange={e => setTitle(e.target.value)} placeholder="z. B. Morgenlauf" />
                </label>
                <label className="field">
                  <span className="field-lbl">Aktivität</span>
                  <select className="field-select" value={actType} onChange={e => setActType(e.target.value)}>
                    <option value="run">Laufen</option>
                    <option value="walk">Gehen</option>
                    <option value="ride">Radfahren</option>
                    <option value="hike">Wandern</option>
                    <option value="cardio">Cardio</option>
                  </select>
                </label>
              </div>
              <div className="field-row">
                <label className="field">
                  <span className="field-lbl">Einheit</span>
                  <select className="field-select" value={workoutType} onChange={e => setWorkoutType(e.target.value)}>
                    <option value="locker">Locker (Zone 2)</option>
                    <option value="tempo">Tempo</option>
                    <option value="intervall">Intervall</option>
                    <option value="lang">Langer Lauf</option>
                    <option value="wettkampf">Wettkampf</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-lbl">RPE (1–10)</span>
                  <input className="field-input" type="number" min="1" max="10" placeholder="Optional" value={rpe} onChange={e => setRpe(e.target.value)} />
                </label>
              </div>
              {shoes.length > 0 && (
                <label className="field">
                  <span className="field-lbl">Laufschuh</span>
                  <select className="field-select" value={shoeId} onChange={e => setShoeId(e.target.value)}>
                    <option value="">Kein Schuh zugeordnet</option>
                    {shoes.filter(s => !s.retired).map(s => (
                      <option key={s.id} value={s.id}>{s.name} ({s.totalKm} km)</option>
                    ))}
                  </select>
                </label>
              )}
              <input className="field-input" placeholder="Notiz (optional)" maxLength={300} value={notes} onChange={e => setNotes(e.target.value)} />
            </>
          )}

          {mode === 'view' && (initialActivity?.notes || initialActivity?.rpe) && (
            <div className="card-meta">
              {initialActivity.rpe ? `RPE ${initialActivity.rpe}/10 · ` : ''}{initialActivity.notes}
            </div>
          )}

          <input ref={fileRef} type="file" accept=".gpx,application/gpx+xml,text/xml" hidden onChange={handleImportGpx} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {mode === 'ready' && (
              <>
                <button type="button" className="helper-pill" onClick={startDemoRun}>
                  <IconMapPin width={13} height={13} strokeWidth={2} aria-hidden="true" />
                  Demo-Route (5 km)
                </button>
                <button type="button" className="helper-pill" onClick={() => fileRef.current?.click()}>
                  <IconUpload width={13} height={13} strokeWidth={2} aria-hidden="true" />
                  GPX importieren
                </button>
              </>
            )}
            {points.length >= 2 && (
              <button type="button" className="helper-pill" onClick={handleExportGpx}>
                <IconDownload width={13} height={13} strokeWidth={2} aria-hidden="true" />
                GPX exportieren
              </button>
            )}
          </div>
        </div>

        <div className="sheet-foot">
          {mode === 'ready' && (
            <button type="button" className="btn-primary" onClick={startLiveGps}>
              <IconPlay width={14} height={14} aria-hidden="true" />
              Live-GPS starten
            </button>
          )}
          {isRecording && (
            <>
              <button type="button" className="btn-secondary" onClick={togglePause}>
                {paused ? 'Weiter' : 'Pause'}
              </button>
              <button type="button" className="btn-primary" onClick={finishAndPause}>
                Stoppen
              </button>
            </>
          )}
          {mode === 'paused' && (
            <>
              <button type="button" className="btn-secondary" onClick={startLiveGps}>Neu</button>
              <button type="button" className="btn-primary" disabled={saving} onClick={handleSave}>
                {saving ? 'Speichert…' : 'Speichern'}
              </button>
            </>
          )}
          {mode === 'view' && (
            <button type="button" className="btn-secondary" onClick={onClose}>Schließen</button>
          )}
        </div>
      </div>
    </div>
  );
}
