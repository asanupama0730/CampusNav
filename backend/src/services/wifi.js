import { pool } from "../config/db.js";

const BSSID_RE = /^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$/;

function timestampMillis(value) {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || !value.trim()) return NaN;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : Date.parse(value);
}

export function validateWifiScan(measurements, { now = Date.now(), maxAgeMs = 45000, maxFutureMs = 5000, requireTimestamp = false } = {}) {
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
    if (m.timestamp == null) {
      if (requireTimestamp) return { valid: false, reason: "timestamp-required" };
    } else {
      const timestamp = timestampMillis(m.timestamp);
      if (!Number.isFinite(timestamp)) return { valid: false, reason: "invalid-timestamp" };
      if (timestamp < now - maxAgeMs || timestamp > now + maxFutureMs) {
        return { valid: false, reason: "stale-wifi-scan" };
      }
    }
  }
  return { valid: true };
}

export function estimateWifiPosition(references, measurements, { k = 5, minMatches = 2, timestamp = new Date().toISOString() } = {}) {
  const observed = new Map(measurements.map((m) => [m.bssid.toLowerCase(), m.rssi]));
  const scored = references.map((ref) => {
    let sum = 0;
    let matched = 0;
    for (const [bssid, rssi] of observed) {
      if (ref.signals.has(bssid)) {
        sum += Math.abs(rssi - ref.signals.get(bssid));
        matched++;
      } else sum += 18;
    }
    for (const bssid of ref.signals.keys()) if (!observed.has(bssid)) sum += 18;
    return {
      ...ref,
      distance: sum / Math.max(1, observed.size + ref.signals.size),
      matched,
    };
  }).sort((a, b) => a.distance - b.distance);

  const candidates = scored.slice(0, k).filter((candidate) => candidate.matched >= minMatches);
  if (!candidates.length) {
    return { status: "unknown", reason: "insufficient-common-access-points", mode: "INDOOR_WIFI", confidence: 0 };
  }

  const best = candidates[0];
  const neighbors = candidates.filter((candidate) =>
    candidate.buildingId === best.buildingId && candidate.floorId === best.floorId);
  const averageDistance = neighbors.reduce((sum, candidate) => sum + candidate.distance, 0) / neighbors.length;
  const matchRatio = Math.min(...neighbors.map((candidate) =>
    candidate.matched / Math.max(1, Math.min(observed.size, candidate.signals.size))));
  const confidence = Math.max(0, Math.min(0.99,
    (1 - averageDistance / 35) * Math.min(1, best.matched / 3) * matchRatio));
  const status = confidence < 0.35 ? "low-confidence" : "resolved";
  const weights = neighbors.map((candidate) => 1 / Math.max(1, candidate.distance));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const hasCoordinates = neighbors.every((candidate) =>
    Number.isFinite(candidate.x) && Number.isFinite(candidate.y));
  const x = hasCoordinates
    ? neighbors.reduce((sum, candidate, index) => sum + candidate.x * weights[index], 0) / totalWeight
    : null;
  const y = hasCoordinates
    ? neighbors.reduce((sum, candidate, index) => sum + candidate.y * weights[index], 0) / totalWeight
    : null;
  const uncertaintyRadius = hasCoordinates && neighbors.length > 1
    ? Math.sqrt(neighbors.reduce((sum, candidate, index) => {
      const dx = candidate.x - x, dy = candidate.y - y;
      return sum + weights[index] * (dx * dx + dy * dy);
    }, 0) / totalWeight)
    : null;

  return {
    status,
    mode: "INDOOR_WIFI",
    buildingId: best.buildingId,
    buildingName: best.buildingName,
    floorId: status === "low-confidence" ? null : best.floorId,
    floorName: status === "low-confidence" ? null : best.floorName,
    indoorPosition: hasCoordinates && status === "resolved"
      ? { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }
      : null,
    uncertaintyRadius: uncertaintyRadius == null ? null : Number(uncertaintyRadius.toFixed(2)),
    nearestNodeId: status === "low-confidence" ? null : best.nodeId,
    referencePointId: status === "low-confidence" ? null : best.referenceId,
    confidence: Number(confidence.toFixed(3)),
    timestamp,
  };
}

export function smoothWifiPosition(position, previous, alpha = 0.35) {
  if (position.status !== "resolved" || previous?.status !== "resolved" ||
      position.buildingId !== previous.buildingId || position.floorId !== previous.floorId ||
      !position.indoorPosition || !previous.indoorPosition) return position;
  return {
    ...position,
    indoorPosition: {
      x: Number((previous.indoorPosition.x + alpha * (position.indoorPosition.x - previous.indoorPosition.x)).toFixed(2)),
      y: Number((previous.indoorPosition.y + alpha * (position.indoorPosition.y - previous.indoorPosition.y)).toFixed(2)),
    },
  };
}

export async function matchWifiFingerprint(measurements, { k = 5 } = {}) {
  const validation = validateWifiScan(measurements);
  if (!validation.valid) return { status: "invalid", reason: validation.reason, mode: "INDOOR_WIFI", confidence: 0 };

  const [rows] = await pool.query(
    `SELECT r.id AS reference_id, r.building_id, b.name AS building_name,
            r.floor_id, f.name AS floor_name, r.node_id,
            r.indoor_x, r.indoor_y, m.bssid, AVG(m.rssi) AS rssi,
            COUNT(m.id) AS sample_count
       FROM wifi_reference_points r
       JOIN wifi_measurements m ON m.reference_point_id = r.id
       JOIN buildings b ON b.id = r.building_id
       JOIN floors f ON f.id = r.floor_id
       JOIN wifi_access_points a ON a.bssid = m.bssid
      WHERE m.synthetic = 0 AND a.enabled = 1
      GROUP BY r.id, r.building_id, b.name, r.floor_id, f.name, r.node_id,
               r.indoor_x, r.indoor_y, m.bssid`,
  );
  if (!rows.length) return { status: "uncalibrated", reason: "no-fingerprints", mode: "INDOOR_WIFI", confidence: 0 };

  const refs = new Map();
  for (const row of rows) {
    const bssid = row.bssid.toLowerCase();
    const ref = refs.get(row.reference_id) || {
      referenceId: row.reference_id,
      buildingId: row.building_id,
      buildingName: row.building_name,
      floorId: row.floor_id,
      floorName: row.floor_name,
      nodeId: row.node_id,
      x: row.indoor_x == null ? null : Number(row.indoor_x),
      y: row.indoor_y == null ? null : Number(row.indoor_y),
      signals: new Map(),
    };
    ref.signals.set(bssid, Number(row.rssi));
    refs.set(row.reference_id, ref);
  }

  const observedAt = measurements.reduce((latest, measurement) => {
    const timestamp = timestampMillis(measurement.timestamp);
    return Number.isFinite(timestamp) ? Math.max(latest, timestamp) : latest;
  }, 0);
  const position = estimateWifiPosition([...refs.values()], measurements, {
    k,
    ...(observedAt > 0 && { timestamp: new Date(observedAt).toISOString() }),
  });
  if (position.status !== "resolved" || !position.indoorPosition) return position;
  const [nodes] = await pool.query(
    "SELECT id, x, y FROM nodes WHERE building_id=? AND floor_id=?",
    [position.buildingId, position.floorId],
  );
  const nearest = nodes.reduce((best, node) => {
    const distance = Math.hypot(Number(node.x) - position.indoorPosition.x, Number(node.y) - position.indoorPosition.y);
    return !best || distance < best.distance ? { id: node.id, distance } : best;
  }, null);
  return nearest ? { ...position, nearestNodeId: nearest.id } : position;
}
