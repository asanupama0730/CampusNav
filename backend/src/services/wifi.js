import { pool } from "../config/db.js";

const BSSID_RE = /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/;

export function validateWifiScan(measurements) {
  if (!Array.isArray(measurements) || measurements.length < 1 || measurements.length > 100) {
    return { valid: false, reason: "measurements must contain 1 to 100 entries" };
  }
  for (const m of measurements) {
    if (!m || typeof m.bssid !== "string" || !BSSID_RE.test(m.bssid)) {
      return { valid: false, reason: "invalid-bssid" };
    }
    if (!Number.isInteger(m.rssi) || m.rssi < -120 || m.rssi > -20) {
      return { valid: false, reason: "invalid-rssi" };
    }
  }
  return { valid: true };
}

export async function matchWifiFingerprint(measurements, { k = 3 } = {}) {
  const validation = validateWifiScan(measurements);
  if (!validation.valid) return { status: "invalid", reason: validation.reason, mode: "INDOOR_WIFI", confidence: 0 };

  const [rows] = await pool.query(
    `SELECT r.id AS reference_id, r.building_id, r.floor_id, r.node_id,
            r.indoor_x, r.indoor_y, m.bssid, AVG(m.rssi) AS rssi,
            COUNT(m.id) AS sample_count
       FROM wifi_reference_points r
       JOIN wifi_measurements m ON m.reference_point_id = r.id
      WHERE m.synthetic = 0
      GROUP BY r.id, r.building_id, r.floor_id, r.node_id, r.indoor_x, r.indoor_y, m.bssid`,
  );
  if (!rows.length) return { status: "uncalibrated", reason: "no-fingerprints", mode: "INDOOR_WIFI", confidence: 0 };

  const observed = new Map(measurements.map((m) => [m.bssid.toLowerCase(), m.rssi]));
  const refs = new Map();
  for (const row of rows) {
    const bssid = row.bssid.toLowerCase();
    const ref = refs.get(row.reference_id) || {
      referenceId: row.reference_id,
      buildingId: row.building_id,
      floorId: row.floor_id,
      nodeId: row.node_id,
      x: row.indoor_x == null ? null : Number(row.indoor_x),
      y: row.indoor_y == null ? null : Number(row.indoor_y),
      signals: new Map(),
    };
    ref.signals.set(bssid, Number(row.rssi));
    refs.set(row.reference_id, ref);
  }

  const scored = [...refs.values()].map((ref) => {
    const observedKeys = [...observed.keys()];
    let sum = 0;
    let matched = 0;
    for (const bssid of observedKeys) {
      if (ref.signals.has(bssid)) {
        sum += Math.abs(observed.get(bssid) - ref.signals.get(bssid));
        matched++;
      } else {
        sum += 18;
      }
    }
    for (const bssid of ref.signals.keys()) {
      if (!observed.has(bssid)) sum += 18;
    }
    const distance = sum / Math.max(1, observedKeys.length + ref.signals.size);
    return { ...ref, distance, matched };
  }).sort((a, b) => a.distance - b.distance);

  const candidates = scored.slice(0, k).filter((n) => n.matched > 0);
  if (!candidates.length) return { status: "unknown", reason: "no-common-access-point", mode: "INDOOR_WIFI", confidence: 0 };
  const result = candidates[0];
  const neighbors = candidates.filter((n) => n.buildingId === result.buildingId && n.floorId === result.floorId);

  const averageDistance = neighbors.reduce((sum, n) => sum + n.distance, 0) / neighbors.length;
  const confidence = Math.max(0, Math.min(0.99, 1 - averageDistance / 35));
  const status = confidence < 0.35 ? "low-confidence" : "resolved";

  let x = null, y = null;
  if (neighbors.every((n) => n.x != null && n.y != null)) {
    const weights = neighbors.map((n) => 1 / Math.max(1, n.distance));
    const total = weights.reduce((sum, w) => sum + w, 0);
    x = neighbors.reduce((sum, n, i) => sum + n.x * weights[i], 0) / total;
    y = neighbors.reduce((sum, n, i) => sum + n.y * weights[i], 0) / total;
  }

  return {
    status,
    mode: "INDOOR_WIFI",
    buildingId: result.buildingId,
    floorId: status === "low-confidence" ? null : result.floorId,
    indoorPosition: x == null ? null : { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) },
    nearestNodeId: status === "low-confidence" ? null : result.nodeId,
    referencePointId: status === "low-confidence" ? null : result.referenceId,
    confidence: Number(confidence.toFixed(3)),
    timestamp: new Date().toISOString(),
  };
}
