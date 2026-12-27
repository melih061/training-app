/* Zero-dependency GPS / Running math & GPX 1.1 parser/exporter.
   Shared between server, client, localApi, and unit tests. */

const EARTH_RADIUS_M = 6371000;
const toRad = deg => (deg * Math.PI) / 180;

export function haversineMeters(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return 0;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_M * c;
}

export function normalizePoint(p) {
  if (!p || typeof p !== 'object') return null;
  const lat = Number(p.lat ?? p.latitude);
  const lon = Number(p.lon ?? p.lng ?? p.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const eleRaw = p.ele ?? p.alt ?? p.altitude;
  const ele = Number.isFinite(Number(eleRaw)) && eleRaw !== null && eleRaw !== '' ? Math.round(Number(eleRaw) * 10) / 10 : null;
  const tsRaw = p.ts ?? p.time ?? p.timestamp;
  const ts = typeof tsRaw === 'string' ? Date.parse(tsRaw) : Number(tsRaw);
  return {
    lat: Math.round(lat * 1e6) / 1e6,
    lon: Math.round(lon * 1e6) / 1e6,
    ele,
    ts: Number.isFinite(ts) && ts > 0 ? Math.round(ts) : 0,
  };
}

export function computeRouteStats(rawPoints = [], opts = {}) {
  const points = rawPoints.map(normalizePoint).filter(Boolean);
  const weightKg = Number.isFinite(Number(opts.weightKg)) && Number(opts.weightKg) > 0 ? Number(opts.weightKg) : 85;
  const fallbackDurationS = Number.isFinite(Number(opts.durationS)) && Number(opts.durationS) > 0
    ? Math.round(Number(opts.durationS))
    : 0;

  if (points.length < 2) {
    const durationS = fallbackDurationS;
    return {
      points,
      distanceM: 0,
      distanceKm: 0,
      durationS,
      avgPaceS: null,
      elevGainM: 0,
      kcal: 0,
      splits: [],
    };
  }

  let distanceM = 0;
  let elevGainM = 0;
  let prevEle = points[0].ele;
  const startTs = points[0].ts;
  const lastTs = points[points.length - 1].ts;
  const tsDurationS = startTs && lastTs && lastTs > startTs ? Math.round((lastTs - startTs) / 1000) : 0;
  const durationS = fallbackDurationS || tsDurationS;

  const splits = [];
  let nextKmMark = 1000;
  let splitStartElapsed = 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const segM = haversineMeters(prev.lat, prev.lon, cur.lat, cur.lon);
    // Ignore tiny GPS teleport outliers (> 250 m in < 1s)
    const dtS = (cur.ts && prev.ts && cur.ts > prev.ts) ? (cur.ts - prev.ts) / 1000 : null;
    if (dtS !== null && dtS < 2 && segM > 120) continue;

    distanceM += segM;
    if (cur.ele !== null && prevEle !== null) {
      const diff = cur.ele - prevEle;
      // Ignore barometric/GPS micro-jitter below 1.2 m
      if (diff >= 1.2) {
        elevGainM += diff;
        prevEle = cur.ele;
      } else if (diff <= -1.2) {
        prevEle = cur.ele;
      }
    } else if (cur.ele !== null) {
      prevEle = cur.ele;
    }

    while (distanceM >= nextKmMark && durationS > 0) {
      const elapsedS = startTs && cur.ts && cur.ts > startTs
        ? Math.round((cur.ts - startTs) / 1000)
        : Math.round((nextKmMark / Math.max(1, distanceM)) * durationS);
      const paceSec = Math.max(120, Math.round(elapsedS - splitStartElapsed));
      splits.push({ km: splits.length + 1, paceSec, elapsedSec: elapsedS });
      splitStartElapsed = elapsedS;
      nextKmMark += 1000;
    }
  }

  const distanceKm = Math.round((distanceM / 1000) * 100) / 100;
  const avgPaceS = distanceM >= 50 && durationS > 0 ? Math.round(durationS / (distanceM / 1000)) : null;
  const kcal = Math.round(distanceKm * weightKg * 1.036);

  return {
    points,
    distanceM: Math.round(distanceM),
    distanceKm,
    durationS,
    avgPaceS,
    elevGainM: Math.round(elevGainM),
    kcal,
    splits,
  };
}

export function formatPace(secPerKm) {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
  const total = Math.round(secPerKm);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')} /km`;
}

export function formatDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const xmlEscape = str =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function exportGPX(activity = {}) {
  const title = xmlEscape(activity.title || 'Lauf');
  const type = xmlEscape(activity.type || 'running');
  const points = (activity.points || []).map(normalizePoint).filter(Boolean);
  const fallbackBaseTs = Date.now() - Math.max(0, Number(activity.durationS || 0)) * 1000;

  const trkpts = points.map((p, idx) => {
    const eleXml = p.ele !== null ? `<ele>${p.ele.toFixed(1)}</ele>` : '';
    const ts = p.ts || Math.round(fallbackBaseTs + idx * 5000);
    const timeXml = `<time>${new Date(ts).toISOString()}</time>`;
    return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${eleXml}${timeXml}</trkpt>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Training App" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${title}</name>
    <time>${new Date(points[0]?.ts || fallbackBaseTs).toISOString()}</time>
  </metadata>
  <trk>
    <name>${title}</name>
    <type>${type}</type>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;
}

export function parseGPX(xmlString) {
  const text = String(xmlString || '');
  if (!/<trkpt\b/i.test(text) && !/<rtept\b/i.test(text)) {
    throw new Error('Keine gültigen GPS-Punkte in der GPX-Datei gefunden');
  }

  const nameMatch = text.match(/<trk>[\s\S]*?<name>([^<]+)<\/name>/i)
    || text.match(/<metadata>[\s\S]*?<name>([^<]+)<\/name>/i);
  const name = nameMatch ? nameMatch[1].trim().slice(0, 80) : 'Importierter Lauf';

  const points = [];
  const trkptRe = /<(?:trkpt|rtept)\b([^>]*)>([\s\S]*?)<\/(?:trkpt|rtept)>|<(?:trkpt|rtept)\b([^>]*)\/>/gi;
  let m;
  while ((m = trkptRe.exec(text)) !== null) {
    const attrs = m[1] ?? m[3] ?? '';
    const body = m[2] ?? '';
    const latM = attrs.match(/\blat\s*=\s*["']([^"']+)["']/i);
    const lonM = attrs.match(/\blon\s*=\s*["']([^"']+)["']/i);
    if (!latM || !lonM) continue;
    const eleM = body.match(/<ele>([^<]+)<\/ele>/i);
    const timeM = body.match(/<time>([^<]+)<\/time>/i);
    const norm = normalizePoint({
      lat: Number(latM[1]),
      lon: Number(lonM[1]),
      ele: eleM ? Number(eleM[1]) : null,
      ts: timeM ? Date.parse(timeM[1].trim()) : 0,
    });
    if (norm) points.push(norm);
    if (points.length >= 20000) break;
  }

  if (points.length < 2) {
    throw new Error('GPX-Datei enthält weniger als 2 gültige Koordinaten');
  }
  return { name, points };
}

/* Realistic ~5 km Cologne / Rhine riverside loop for indoor & desktop testing */
export function buildDemoRoute(startTs = Date.now() - 26 * 60 * 1000) {
  const waypoints = [
    [50.9385, 6.9612, 48],
    [50.9412, 6.9630, 49],
    [50.9445, 6.9648, 50],
    [50.9478, 6.9665, 51],
    [50.9512, 6.9682, 52],
    [50.9540, 6.9708, 51],
    [50.9544, 6.9746, 49],
    [50.9516, 6.9762, 48],
    [50.9482, 6.9744, 49],
    [50.9448, 6.9730, 52],
    [50.9415, 6.9718, 53],
    [50.9382, 6.9704, 51],
    [50.9362, 6.9672, 49],
    [50.9369, 6.9634, 48],
    [50.9385, 6.9612, 48],
  ];

  const dense = [];
  const subSteps = 4;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [la1, lo1, el1] = waypoints[i];
    const [la2, lo2, el2] = waypoints[i + 1];
    for (let s = 0; s < subSteps; s++) {
      const t = s / subSteps;
      dense.push([
        la1 + (la2 - la1) * t,
        lo1 + (lo2 - lo1) * t,
        el1 + (el2 - el1) * t,
      ]);
    }
  }
  dense.push(waypoints[waypoints.length - 1]);

  // Pace ~5:12 /km across the interpolated loop
  const stepMs = Math.round((26 * 60 * 1000) / Math.max(1, dense.length - 1));
  return dense.map(([lat, lon, ele], idx) => ({
    lat: Math.round(lat * 1e6) / 1e6,
    lon: Math.round(lon * 1e6) / 1e6,
    ele: Math.round(ele * 10) / 10,
    ts: startTs + idx * stepMs,
  }));
}

export const DEMO_ROUTE_POINTS = buildDemoRoute(1766760000000);

/* Lightweight downsampling so overview maps render dozens of routes fast */
export function samplePoints(points = [], maxPoints = 80) {
  if (!Array.isArray(points) || points.length <= maxPoints) return points;
  const out = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i++) {
    out.push(points[Math.round(i * step)]);
  }
  return out;
}

/* Rolling live pace (sec/km) over the trailing windowSec of GPS points */
export function computeCurrentPace(rawPoints = [], windowSec = 15) {
  const pts = rawPoints.map(normalizePoint).filter(Boolean);
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1];
  const cutoffTs = last.ts ? last.ts - windowSec * 1000 : 0;
  let distM = 0;
  let startIdx = pts.length - 1;
  for (let i = pts.length - 1; i > 0; i--) {
    const cur = pts[i];
    const prev = pts[i - 1];
    distM += haversineMeters(prev.lat, prev.lon, cur.lat, cur.lon);
    startIdx = i - 1;
    if (cutoffTs && prev.ts && prev.ts <= cutoffTs) break;
    if (!cutoffTs && pts.length - startIdx >= 5) break;
  }
  if (distM < 15) return null;
  const elapsedS = last.ts && pts[startIdx].ts && last.ts > pts[startIdx].ts
    ? (last.ts - pts[startIdx].ts) / 1000
    : (pts.length - 1 - startIdx) * 3;
  if (elapsedS <= 0) return null;
  const paceS = Math.round(elapsedS / (distM / 1000));
  return paceS >= 120 && paceS <= 1500 ? paceS : null;
}

/* Personal records aggregated across all saved GPS runs */
export function computeRunningPRs(activities = []) {
  let totalKm = 0;
  let longestKm = 0;
  let bestPaceS = null;
  let fastest1kS = null;
  let fastest5kS = null;
  let fastest10kS = null;

  for (const a of activities) {
    const distKm = Number(a.distanceKm ?? (a.distanceM ? a.distanceM / 1000 : 0)) || 0;
    const durS = Number(a.durationS) || 0;
    const paceS = Number(a.avgPaceS) || (distKm >= 0.5 && durS > 0 ? durS / distKm : null);
    totalKm += distKm;
    if (distKm > longestKm) longestKm = distKm;
    if (paceS && distKm >= 1.0 && (bestPaceS === null || paceS < bestPaceS)) {
      bestPaceS = Math.round(paceS);
    }
    for (const sp of (a.splits || [])) {
      const p = Number(sp.paceSec);
      if (Number.isFinite(p) && p >= 120 && (fastest1kS === null || p < fastest1kS)) {
        fastest1kS = Math.round(p);
      }
    }
    if (distKm >= 5 && durS > 0) {
      const est5k = Math.round((durS / distKm) * 5);
      if (fastest5kS === null || est5k < fastest5kS) fastest5kS = est5k;
    }
    if (distKm >= 10 && durS > 0) {
      const est10k = Math.round((durS / distKm) * 10);
      if (fastest10kS === null || est10k < fastest10kS) fastest10kS = est10k;
    }
  }

  return {
    totalRuns: activities.length,
    totalKm: Math.round(totalKm * 10) / 10,
    longestKm: Math.round(longestKm * 100) / 100,
    bestPaceS,
    fastest1kS,
    fastest5kS,
    fastest10kS,
  };
}

/* Riegel race-time predictions & 4 evidence-based training pace zones */
export function computePaceZones(refDistanceKm = 5, refDurationS = 1500) {
  const d = Math.max(0.4, Number(refDistanceKm) || 5);
  const t = Math.max(60, Number(refDurationS) || 1500);
  const predict = targetKm => Math.round(t * Math.pow(targetKm / d, 1.06));
  const t5k = predict(5);
  const pace5k = t5k / 5; // sec/km

  return {
    predictions: [
      { label: '5 km', km: 5, timeS: t5k, paceS: Math.round(t5k / 5) },
      { label: '10 km', km: 10, timeS: predict(10), paceS: Math.round(predict(10) / 10) },
      { label: 'Halbmarathon', km: 21.0975, timeS: predict(21.0975), paceS: Math.round(predict(21.0975) / 21.0975) },
      { label: 'Marathon', km: 42.195, timeS: predict(42.195), paceS: Math.round(predict(42.195) / 42.195) },
    ],
    zones: [
      { key: 'easy', label: 'Locker (Zone 2)', minPaceS: Math.round(pace5k * 1.24), maxPaceS: Math.round(pace5k * 1.38) },
      { key: 'marathon', label: 'Marathon-Pace', minPaceS: Math.round(pace5k * 1.12), maxPaceS: Math.round(pace5k * 1.18) },
      { key: 'threshold', label: 'Schwelle (Tempo)', minPaceS: Math.round(pace5k * 1.04), maxPaceS: Math.round(pace5k * 1.09) },
      { key: 'interval', label: 'Intervall (VO2max)', minPaceS: Math.round(pace5k * 0.93), maxPaceS: Math.round(pace5k * 0.98) },
    ],
  };
}
