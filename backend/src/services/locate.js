import { graph } from "./graph.js";

// Optional surveyed entrance (set ENTRANCE_LAT / ENTRANCE_LNG in .env)
const lat = parseFloat(process.env.ENTRANCE_LAT), lng = parseFloat(process.env.ENTRANCE_LNG);
export const GEO = { entrance: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null, radiusM: 40, maxAccuracyM: 50 };

const haversine = (a, b) => {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

function place(nodeId, source, confidence, extra = {}) {
  const { nodeMap, floors } = graph();
  const n = nodeMap[nodeId];
  const floorName = floors.find((f) => f.id === n.floorId)?.name;
  return {
    resolved: true,
    source,
    mode: source === "qr" ? "QR_CHECKPOINT" : source === "gps" ? "OUTDOOR_GPS" : "INDOOR_WIFI",
    confidence,
    nodeId,
    floorId: n.floorId ?? null,
    buildingId: n.buildingId ?? null,
    title: n.name || n.via || "Campus location",
    subtitle: floorName || (n.floorId ? n.floorId : "Campus outdoor map"),
    ...extra,
  };
}

/**
 * Where is the user?  QR checkpoint > BLE beacons > GPS (outdoors only). Nothing is stored.
 * qr: URL with ?start=NODE_ID or a bare node id. beacons: [{id, rssi}]. gps: {lat, lng, accuracy}.
 */
export function locate({ qr, beacons, gps } = {}, geo = GEO) {
  const { nodeMap, beacons: known } = graph();
  if (qr) {
    let id = String(qr).trim();
    try { id = new URL(id).searchParams.get("start") || id; } catch { /* bare id */ }
    return nodeMap[id] ? place(id, "qr", 1) : { resolved: false, reason: "unknown-qr" };
  }
  if (Array.isArray(beacons) && beacons.length) {
    const seen = beacons.filter((b) => known[b.id] && nodeMap[known[b.id]] && b.rssi > -85).sort((a, b) => b.rssi - a.rssi);
    if (!seen.length) return { resolved: false, reason: "no-known-beacon" };
    return place(known[seen[0].id], "beacon", Math.max(0.3, Math.min(0.95, (seen[0].rssi + 95) / 45)));
  }
  if (gps) {
    if (!geo.entrance) return { resolved: false, reason: "gps-not-configured" };
    if (gps.accuracy > geo.maxAccuracyM) return { resolved: false, reason: "low-accuracy" };
    const d = haversine(gps, geo.entrance);
    return d <= geo.radiusM ? place("G_ENT", "gps", 0.6, { distanceM: Math.round(d) }) : { resolved: false, reason: "outside-campus" };
  }
  return { resolved: false, reason: "no-signal" };
}
