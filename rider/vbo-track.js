// A track from the timing lines a RaceBox (or other VBO) export carries in `[laptiming]`:
// the start/finish line the device timed this session with, plus any split and finish lines.
// Same rules as Android's VboTrack.

export const SAME_LINE_M = 25;
const DEFAULT_NAME = 'RaceBox track';
const R = 6371000, RAD = Math.PI / 180;

const norm = b => ((b % 360) + 360) % 360;
const delta = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
function distance(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return norm(Math.atan2(y, x) / RAD);
}
// Geo.segmentIntersection on Android: do segments p–q and a–b cross?
function crosses(p, q, a, b) {
  const ax = q.lon - p.lon, ay = q.lat - p.lat, bx = b.lon - a.lon, by = b.lat - a.lat;
  const dx = p.lon - a.lon, dy = p.lat - a.lat, den = ay * bx - ax * by;
  if (Math.abs(den) < 1e-18) return false;
  const t = (dx * by - dy * bx) / den, u = (dx * ay - dy * ax) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/**
 * Gate across the line's centre. Travel is perpendicular to the line, in the direction the
 * ride first crossed it; without a crossing, 90° left of first→second end (LapViz's rule).
 */
function gateOf({a, b}, path) {
  const length = distance(a, b);
  if (!(length >= 2 && length <= 300)) return null;
  const across = bearing(a, b), left = norm(across - 90), right = norm(across + 90);
  let travel = null;
  for (let i = 1; i < path.length && travel == null; i++) {
    if (distance(path[i - 1], path[i]) > 0.5 && crosses(path[i - 1], path[i], a, b)) travel = bearing(path[i - 1], path[i]);
  }
  return {lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2,
    bearing: travel != null && delta(travel, right) < delta(travel, left) ? right : left, halfWidth: Math.max(3, length / 2)};
}

/**
 * A `.pevtrack` document from a VBO's `{venue, lines}`, or null when it has no usable start
 * line. `path` is the ride as [{lat, lon}].
 */
export function vboTrackDoc({venue, lines}, path, {id, createdAtEpochMs}) {
  const kind = k => l => l.kind.toLowerCase() === k;
  const start = lines.find(kind('start'));
  const startGate = start && gateOf(start, path);
  if (!startGate) return null;
  let finish = lines.find(kind('finish'));
  finish = finish && gateOf(finish, path);
  if (finish && distance(finish, startGate) <= SAME_LINE_M) finish = null;
  const splits = lines.filter(kind('split')).map(l => gateOf(l, path)).filter(Boolean);
  const gates = [startGate, finish, ...splits].filter(Boolean);
  const pts = [...path.filter(p => gates.some(g => distance(p, g) < 3000)), ...gates];
  const minLat = Math.min(...pts.map(p => p.lat)), maxLat = Math.max(...pts.map(p => p.lat));
  const minLon = Math.min(...pts.map(p => p.lon)), maxLon = Math.max(...pts.map(p => p.lon));
  const mLat = 30 / 111195, mLon = mLat / Math.cos((minLat + maxLat) / 2 * RAD);
  return {
    format: 'pevracer-track', version: 1, id, name: venue?.trim().slice(0, 80) || DEFAULT_NAME,
    mode: finish ? 'POINT_TO_POINT' : 'CIRCUIT',
    startFinishLat: startGate.lat, startFinishLon: startGate.lon, startFinishBearingDeg: startGate.bearing,
    finishLat: finish?.lat ?? null, finishLon: finish?.lon ?? null, finishBearingDeg: finish?.bearing ?? null,
    gateHalfWidthM: startGate.halfWidth, finishHalfWidthM: finish?.halfWidth ?? null,
    minLat: minLat - mLat, maxLat: maxLat + mLat, minLon: minLon - mLon, maxLon: maxLon + mLon,
    createdAtEpochMs,
    sectors: splits.length ? [startGate, ...splits].map((g, i) => ({index: i, name: 'S' + (i + 1),
      entryLat: g.lat, entryLon: g.lon, bearingDeg: g.bearing, halfWidthM: g.halfWidth})) : [],
  };
}

/** True when `existing` (a track document) already is `imported`: same mode, same start line. */
export const sameTrack = (existing, imported) => existing?.mode === imported.mode &&
  distance({lat: existing.startFinishLat, lon: existing.startFinishLon}, {lat: imported.startFinishLat, lon: imported.startFinishLon}) <= SAME_LINE_M;
