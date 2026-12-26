import { Router } from "express";
import { pool } from "../config/db.js";
import { getFaculty, getFloors, getPlaces, searchPlaces, getBuildings, getBuildingFloors, getOutdoorMap } from "../repositories/campus.js";
import { findRoute } from "../services/routing.js";
import { locate } from "../services/locate.js";
import { badRequest, isId, wrap } from "../middleware/http.js";
import { validateGpsReading, GpsFilter, distanceBetweenGps } from "../services/gps.js";
import { validateWifiScan, matchWifiFingerprint, smoothWifiPosition } from "../services/wifi.js";
import { generateQr, campusAppUrl } from "../services/qr.js";
import { parseCsv } from "../utils/csv.js";
import crypto from "node:crypto";

export const api = Router();

const requireAdmin = (req, res, next) => {
  const configured = process.env.ADMIN_API_TOKEN;
  if (!configured) return res.status(503).json({ error: "admin-api-token-not-configured" });
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const tokenBytes = Buffer.from(token);
  const configuredBytes = Buffer.from(configured);
  if (!token || tokenBytes.length !== configuredBytes.length ||
      !crypto.timingSafeEqual(tokenBytes, configuredBytes)) {
    return res.status(401).json({ error: "unauthorized" });
  }
  next();
};

api.get("/health", wrap(async (_req, res) => { await pool.query("SELECT 1"); res.json({ ok: true, database: "connected" }); }));
api.get("/floors", wrap(async (req, res) => res.json(await getFloors(req.query.buildingId))));
api.get("/places", wrap(async (_req, res) => res.json(await getPlaces())));
api.get("/faculty", wrap(async (_req, res) => res.json(await getFaculty())));

api.get("/search", wrap(async (req, res) => {
  const q = String(req.query.q ?? "");
  if (q.length > 80) return badRequest(res, "query too long");
  res.json(await searchPlaces(q));
}));

api.post("/route", wrap(async (req, res) => {
  const { startNodeId, endNodeId, accessible = false } = req.body ?? {};
  if (!isId(startNodeId) || !isId(endNodeId)) return badRequest(res, "startNodeId and endNodeId must be valid node ids");
  if (typeof accessible !== "boolean") return badRequest(res, "accessible must be true or false");
  res.json(findRoute({ startNodeId, endNodeId, accessible }));
}));

// body: { qr } | { beacons:[{id,rssi}] } | { gps:{lat,lng,accuracy} }
api.post("/locate", wrap(async (req, res) => {
  const { qr, beacons, gps, wifi } = req.body ?? {};
  if (qr !== undefined && typeof qr !== "string") return badRequest(res, "qr must be a string");
  if (beacons !== undefined && (!Array.isArray(beacons) || beacons.length > 30 ||
      beacons.some((b) => typeof b?.id !== "string" || typeof b?.rssi !== "number"))) return badRequest(res, "beacons must be [{id, rssi}]");
  if (gps !== undefined && !["lat", "lng", "accuracy"].every((k) => typeof gps?.[k] === "number")) return badRequest(res, "gps must be {lat, lng, accuracy}");
  if (wifi !== undefined) return badRequest(res, "Submit Wi-Fi readings to /api/wifi/position with a valid pairing token");
  res.json(locate({ qr, beacons, gps }));
}));

api.get("/buildings", wrap(async (_req, res) => res.json(await getBuildings())));
api.put("/buildings/:id/boundary", requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return badRequest(res, "building id must be valid");
  const boundary = req.body?.boundary;
  if (!Array.isArray(boundary) || boundary.length < 3 || boundary.length > 200 ||
      boundary.some((point) => !Array.isArray(point) || point.length !== 2 ||
        !Number.isFinite(point[0]) || point[0] < -90 || point[0] > 90 ||
        !Number.isFinite(point[1]) || point[1] < -180 || point[1] > 180)) {
    return badRequest(res, "boundary must contain 3 to 200 [latitude, longitude] points");
  }
  const area = boundary.reduce((sum, point, index) => {
    const next = boundary[(index + 1) % boundary.length];
    return sum + point[1] * next[0] - next[1] * point[0];
  }, 0);
  if (new Set(boundary.map((point) => `${point[0]},${point[1]}`)).size < 3 || Math.abs(area) < 1e-10) {
    return badRequest(res, "boundary must enclose a non-zero geographic area");
  }
  const [[building]] = await pool.query("SELECT id FROM buildings WHERE id=?", [req.params.id]);
  if (!building) return res.status(404).json({ error: "building-not-found" });
  await pool.query(
    `INSERT INTO building_geofences (building_id, boundary) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE boundary=VALUES(boundary)`,
    [req.params.id, JSON.stringify(boundary)],
  );
  res.json({ buildingId: req.params.id, boundary });
}));
api.get("/buildings/:id/floors", wrap(async (req, res) => {
  if (!isId(req.params.id)) return badRequest(res, "building id must be valid");
  res.json(await getBuildingFloors(req.params.id));
}));
api.get("/outdoor", wrap(async (_req, res) => res.json(await getOutdoorMap())));
api.get("/floors/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return badRequest(res, "floor id must be valid");
  const floors = await getFloors();
  const floor = floors.find((f) => f.id === req.params.id);
  if (!floor) return res.status(404).json({ error: "floor-not-found" });
  res.json(floor);
}));

const gpsFilters = new Map();
api.post("/gps/update", wrap(async (req, res) => {
  const body = req.body ?? {};
  const sessionId = typeof body.sessionId === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(body.sessionId)
    ? body.sessionId : null;
  const reading = { lat: body.lat, lng: body.lng, accuracy: body.accuracy,
    heading: typeof body.heading === "number" ? body.heading : null,
    speed: typeof body.speed === "number" ? body.speed : null,
    timestamp: body.timestamp ?? Date.now() };
  const validation = validateGpsReading(reading);
  if (!validation.valid) return badRequest(res, validation.reason);
  if (!sessionId) return badRequest(res, "sessionId must identify this browser session");

  const [controlRows] = await pool.query(
    `SELECT outdoor_node_id AS nodeId, location_name AS name, latitude, longitude,
            COALESCE(accuracy_m, 20) AS accuracy
       FROM gps_control_points
      WHERE outdoor_node_id IS NOT NULL AND latitude IS NOT NULL AND longitude IS NOT NULL`,
  );
  if (controlRows.length) {
    let nearest = null;
    for (const row of controlRows) {
      const d = distanceBetweenGps(reading, { lat: Number(row.latitude), lng: Number(row.longitude) });
      if (!nearest || d < nearest.distanceM) nearest = { ...row, distanceM: d };
    }
    let filter = gpsFilters.get(sessionId);
    if (!filter) { filter = new GpsFilter(); gpsFilters.set(sessionId, filter); }
    const filtered = filter.update(reading);
    const snapRadiusM = Number(process.env.GPS_SNAP_RADIUS_M || 25);
    const aligned = reading.accuracy <= 50 && nearest.distanceM <= Math.max(snapRadiusM, reading.accuracy);
    return res.json({
      mode: "OUTDOOR_GPS",
      status: aligned ? "aligned" : "raw-only",
      rawPosition: { lat: reading.lat, lng: reading.lng, accuracy: reading.accuracy,
        heading: reading.heading, speed: reading.speed, timestamp: reading.timestamp },
      filteredPosition: filtered.filtered,
      snappedPosition: aligned
        ? { lat: Number(nearest.latitude), lng: Number(nearest.longitude), nodeId: nearest.nodeId }
        : null,
      alignment: aligned ? "aligned" : "pending-survey",
      deviationM: Number(nearest.distanceM.toFixed(2)),
    });
  }

  return res.json({
    mode: "OUTDOOR_GPS",
    status: "alignment-pending",
    rawPosition: { lat: reading.lat, lng: reading.lng, accuracy: reading.accuracy,
      heading: reading.heading, speed: reading.speed, timestamp: reading.timestamp },
    filteredPosition: null,
    snappedPosition: null,
    alignment: "pending-survey",
  });
}));

function parseGpsRecord(record) {
  const timestamp = record?.timestamp ? new Date(record.timestamp) : new Date();
  const parsed = {
    id: record?.record_id || record?.id,
    locationName: record?.entrance_or_junction || record?.location_name,
    outdoorNodeId: record?.outdoor_node_id || record?.outdoorNodeId,
    lat: Number(record?.latitude ?? record?.lat),
    lng: Number(record?.longitude ?? record?.lng),
    accuracyM: Number(record?.accuracy_m ?? record?.accuracyM),
    timestamp,
    notes: record?.verification_notes || record?.notes || null,
  };
  if (!isId(parsed.id) || typeof parsed.locationName !== "string" ||
      !parsed.locationName.trim() || parsed.locationName.length > 100 ||
      !isId(parsed.outdoorNodeId) || !Number.isFinite(parsed.lat) ||
      !Number.isFinite(parsed.lng) || !Number.isFinite(parsed.accuracyM) ||
      !Number.isFinite(timestamp.getTime()) || (parsed.notes && String(parsed.notes).length > 255)) {
    return { valid: false, reason: "invalid-record" };
  }
  const gps = validateGpsReading({ lat: parsed.lat, lng: parsed.lng, accuracy: parsed.accuracyM });
  if (!gps.valid) return gps;
  if (parsed.accuracyM > 25) return { valid: false, reason: "accuracy-must-be-25m-or-better" };
  parsed.locationName = parsed.locationName.trim();
  parsed.notes = parsed.notes == null ? null : String(parsed.notes);
  return { valid: true, record: parsed };
}

api.post("/wifi/reference-points", requireAdmin, wrap(async (req, res) => {
  const { id, buildingId, floorId, nodeId, name, indoorX, indoorY } = req.body ?? {};
  if (!isId(buildingId) || !isId(floorId) || typeof name !== "string" ||
      name.length > 100 || typeof indoorX !== "number" || typeof indoorY !== "number") {
    return badRequest(res, "buildingId, floorId, name, indoorX and indoorY are required");
  }
  const [[floor]] = await pool.query(
    "SELECT width, height FROM floors WHERE id=? AND building_id=?",
    [floorId, buildingId],
  );
  if (!floor) return res.status(404).json({ error: "floor-not-found-for-building" });
  if (indoorX < 0 || indoorX > floor.width || indoorY < 0 || indoorY > floor.height) {
    return badRequest(res, "indoor coordinates must fall within the selected floor map");
  }
  if (nodeId) {
    const [[node]] = await pool.query("SELECT id FROM nodes WHERE id=? AND floor_id=?", [nodeId, floorId]);
    if (!node) return res.status(404).json({ error: "node-not-found-on-floor" });
  }
  const referenceId = isId(id) ? id : `W_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await pool.query(
    `INSERT INTO wifi_reference_points
      (id,building_id,floor_id,node_id,name,indoor_x,indoor_y,verification_status)
     VALUES (?,?,?,?,?,?,?, 'calibration')
     ON DUPLICATE KEY UPDATE building_id=VALUES(building_id), floor_id=VALUES(floor_id),
       node_id=VALUES(node_id), name=VALUES(name), indoor_x=VALUES(indoor_x), indoor_y=VALUES(indoor_y)`,
    [referenceId, buildingId, floorId, nodeId || null, name, indoorX, indoorY],
  );
  res.status(201).json({ id: referenceId, buildingId, floorId, name, indoorX, indoorY });
}));

api.post("/gps/control-points", requireAdmin, wrap(async (req, res) => {
  const { id, locationName, outdoorNodeId, lat, lng, accuracyM, timestamp, notes } = req.body ?? {};
  if (!isId(id) || typeof locationName !== "string" || !locationName.trim() ||
      !isId(outdoorNodeId) || typeof lat !== "number" || typeof lng !== "number" ||
      typeof accuracyM !== "number") {
    return badRequest(res, "id, locationName, outdoorNodeId, lat, lng and accuracyM are required");
  }
  const validation = validateGpsReading({ lat, lng, accuracy: accuracyM });
  if (!validation.valid) return badRequest(res, validation.reason);
  if (accuracyM > 25) return badRequest(res, "control point accuracy must be 25 m or better");
  const [[node]] = await pool.query(
    "SELECT id FROM outdoor_nodes WHERE id=?",
    [outdoorNodeId],
  );
  if (!node) return res.status(404).json({ error: "outdoor-node-not-found" });
  await pool.query(
    `INSERT INTO gps_control_points
      (id,location_name,latitude,longitude,outdoor_node_id,accuracy_m,verification_status,recorded_at,notes)
     VALUES (?,?,?,?,?,?,'surveyed',?,?)
     ON DUPLICATE KEY UPDATE location_name=VALUES(location_name), latitude=VALUES(latitude),
       longitude=VALUES(longitude), outdoor_node_id=VALUES(outdoor_node_id),
       accuracy_m=VALUES(accuracy_m), verification_status='surveyed',
       recorded_at=VALUES(recorded_at), notes=VALUES(notes)`,
    [id, locationName.trim(), lat, lng, outdoorNodeId, accuracyM,
      timestamp ? new Date(timestamp) : new Date(), notes || null],
  );
  await pool.query(
    "UPDATE outdoor_nodes SET latitude=?, longitude=?, verification_status='surveyed' WHERE id=?",
    [lat, lng, outdoorNodeId],
  );
  res.status(201).json({ id, locationName: locationName.trim(), outdoorNodeId, lat, lng, accuracyM, status: "surveyed" });
}));

api.get("/gps/control-points", requireAdmin, wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT id, location_name AS locationName, outdoor_node_id AS outdoorNodeId,
            latitude AS lat, longitude AS lng, accuracy_m AS accuracyM,
            verification_status AS verificationStatus, recorded_at AS recordedAt, notes
       FROM gps_control_points ORDER BY outdoor_node_id, recorded_at`,
  );
  res.json(rows);
}));

api.get("/gps/coverage", requireAdmin, wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT n.id AS outdoorNodeId, n.name, n.verification_status AS verificationStatus,
            COUNT(g.id) AS sampleCount, MIN(g.accuracy_m) AS bestAccuracyM
       FROM outdoor_nodes n
       LEFT JOIN gps_control_points g ON g.outdoor_node_id=n.id
      GROUP BY n.id, n.name, n.verification_status
      ORDER BY n.id`,
  );
  res.json(rows);
}));

api.post("/gps/control-points/import", requireAdmin, wrap(async (req, res) => {
  const { records: inputRecords, csv } = req.body ?? {};
  let records = inputRecords;
  if (records === undefined && typeof csv === "string") {
    try {
      records = parseCsv(csv);
    } catch (error) {
      return badRequest(res, error.message);
    }
  }
  if (!Array.isArray(records) || records.length < 1 || records.length > 1000) {
    return badRequest(res, "provide 1 to 1000 GPS survey readings as records or CSV");
  }
  const normalized = records.map(parseGpsRecord);
  const invalid = normalized.findIndex((entry) => !entry.valid);
  if (invalid >= 0) return badRequest(res, `invalid GPS survey record ${invalid + 1}: ${normalized[invalid].reason}`);
  const ready = normalized.map((entry) => entry.record);
  const nodeIds = [...new Set(ready.map((record) => record.outdoorNodeId))];
  const [nodes] = await pool.query(
    `SELECT id FROM outdoor_nodes WHERE id IN (${nodeIds.map(() => "?").join(",")})`,
    nodeIds,
  );
  const knownNodes = new Set(nodes.map((node) => node.id));
  const unknown = nodeIds.find((id) => !knownNodes.has(id));
  if (unknown) return res.status(404).json({ error: "outdoor-node-not-found", outdoorNodeId: unknown });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const record of ready) {
      await connection.query(
        `INSERT INTO gps_control_points
          (id,location_name,latitude,longitude,outdoor_node_id,accuracy_m,verification_status,recorded_at,notes)
         VALUES (?,?,?,?,?,?,'surveyed',?,?)
         ON DUPLICATE KEY UPDATE location_name=VALUES(location_name), latitude=VALUES(latitude),
           longitude=VALUES(longitude), outdoor_node_id=VALUES(outdoor_node_id),
           accuracy_m=VALUES(accuracy_m), verification_status='surveyed',
           recorded_at=VALUES(recorded_at), notes=VALUES(notes)`,
        [record.id, record.locationName, record.lat, record.lng, record.outdoorNodeId,
          record.accuracyM, record.timestamp, record.notes],
      );
      await connection.query(
        "UPDATE outdoor_nodes SET latitude=?, longitude=?, verification_status='surveyed' WHERE id=?",
        [record.lat, record.lng, record.outdoorNodeId],
      );
    }
    await connection.commit();
    res.status(201).json({ imported: ready.length, updatedOutdoorNodes: nodeIds.length });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

api.get("/wifi/reference-points", requireAdmin, wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT id, building_id AS buildingId, floor_id AS floorId, node_id AS nodeId,
            name, indoor_x AS indoorX, indoor_y AS indoorY,
            verification_status AS verificationStatus, COUNT(m.id) AS measurementCount
       FROM wifi_reference_points r
       LEFT JOIN wifi_measurements m ON m.reference_point_id=r.id
      GROUP BY r.id, r.building_id, r.floor_id, r.node_id, r.name, r.indoor_x, r.indoor_y, r.verification_status
      ORDER BY r.building_id, r.floor_id, r.name`,
  );
  res.json(rows);
}));

api.post("/wifi/calibration", requireAdmin, wrap(async (req, res) => {
  const { referencePointId, measurements = [], synthetic = false } = req.body ?? {};
  if (!isId(referencePointId)) return badRequest(res, "referencePointId is required");
  const validation = validateWifiScan(measurements);
  if (!validation.valid) return badRequest(res, validation.reason);
  const [[reference]] = await pool.query(
    "SELECT id FROM wifi_reference_points WHERE id=?",
    [referencePointId],
  );
  if (!reference) return res.status(404).json({ error: "reference-point-not-found" });

  for (const m of measurements) {
    await pool.query(
      `INSERT INTO wifi_access_points (bssid,ssid,building_id,floor_id,enabled,verification_status)
       VALUES (?, ?, (SELECT building_id FROM wifi_reference_points WHERE id=?),
               (SELECT floor_id FROM wifi_reference_points WHERE id=?),1,'calibration')
       ON DUPLICATE KEY UPDATE ssid=COALESCE(VALUES(ssid),ssid), enabled=1`,
      [m.bssid, m.ssid || null, referencePointId, referencePointId],
    );
    await pool.query(
      `INSERT INTO wifi_measurements
        (reference_point_id,bssid,rssi,frequency_mhz,scanned_at,synthetic)
       VALUES (?,?,?,?,?,?)`,
      [referencePointId, m.bssid, m.rssi, m.frequency ?? null,
       m.timestamp ? new Date(m.timestamp) : new Date(), synthetic ? 1 : 0],
    );
  }
  res.status(201).json({ referencePointId, inserted: measurements.length, synthetic: !!synthetic });
}));

api.post("/wifi/position", wrap(async (req, res) => {
  const { measurements = [], pairingToken } = req.body ?? {};
  if (typeof pairingToken !== "string" || pairingToken.length < 24) {
    return res.status(401).json({ error: "pairing-token-required" });
  }
  const hash = crypto.createHash("sha256").update(pairingToken).digest("hex");
  const [[session]] = await pool.query(
    "SELECT id, last_position AS lastPosition FROM positioning_sessions WHERE pairing_token_hash=? AND mode <> 'CALIBRATION' AND expires_at > NOW()",
    [hash],
  );
  if (!session) return res.status(401).json({ error: "invalid-or-expired-pairing-token" });
  const validation = validateWifiScan(measurements, { requireTimestamp: true });
  if (!validation.valid) return badRequest(res, validation.reason);
  const matched = await matchWifiFingerprint(measurements);
  if (typeof session.lastPosition === "string") session.lastPosition = JSON.parse(session.lastPosition);
  const position = smoothWifiPosition(matched, session.lastPosition);
  await pool.query(
    "UPDATE positioning_sessions SET mode=?, last_position=?, last_seen_at=NOW() WHERE id=?",
    [position.status === "resolved" ? "INDOOR_WIFI" : "UNKNOWN", JSON.stringify(position), session.id],
  );
  res.json(position);
}));

api.post("/positioning/pair", requireAdmin, wrap(async (_req, res) => {
  await pool.query("DELETE FROM positioning_sessions WHERE expires_at < NOW()");
  const token = crypto.randomBytes(24).toString("hex");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const id = crypto.randomUUID();
  await pool.query(
    "INSERT INTO positioning_sessions (id,pairing_token_hash,mode,expires_at,last_seen_at) VALUES (?,?,'UNKNOWN',DATE_ADD(NOW(),INTERVAL 24 HOUR),NOW())",
    [id, hash],
  );
  res.status(201).json({ sessionId: id, pairingToken: token, expiresInSeconds: 86400 });
}));

api.get("/positioning/sessions/:id/position", wrap(async (req, res) => {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (token.length < 24) return res.status(401).json({ error: "pairing-token-required" });
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const [[row]] = await pool.query(
    `SELECT last_position AS position, mode, last_seen_at AS updatedAt
       FROM positioning_sessions
      WHERE id=? AND pairing_token_hash=? AND expires_at > NOW()`,
    [req.params.id, hash],
  );
  if (!row) return res.status(401).json({ error: "invalid-or-expired-pairing-token" });
  res.json({ mode: row.mode, position: row.position, updatedAt: row.updatedAt });
}));

api.post("/wifi/calibration/pair", requireAdmin, wrap(async (req, res) => {
  const { referencePointId } = req.body ?? {};
  if (!isId(referencePointId)) return badRequest(res, "referencePointId is required");
  const [[reference]] = await pool.query(
    "SELECT id FROM wifi_reference_points WHERE id=?",
    [referencePointId],
  );
  if (!reference) return res.status(404).json({ error: "reference-point-not-found" });
  await pool.query("DELETE FROM positioning_sessions WHERE expires_at < NOW()");
  const token = crypto.randomBytes(24).toString("hex");
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const id = crypto.randomUUID();
  await pool.query(
    "INSERT INTO positioning_sessions (id,pairing_token_hash,mode,reference_point_id,expires_at,last_seen_at) VALUES (?,?,'CALIBRATION',?,DATE_ADD(NOW(),INTERVAL 1 HOUR),NOW())",
    [id, hash, referencePointId],
  );
  res.status(201).json({ sessionId: id, pairingToken: token, expiresInSeconds: 3600 });
}));

api.post("/wifi/calibration/submit", wrap(async (req, res) => {
  const { pairingToken, measurements = [] } = req.body ?? {};
  if (typeof pairingToken !== "string" || pairingToken.length < 24) {
    return res.status(401).json({ error: "pairing-token-required" });
  }
  const hash = crypto.createHash("sha256").update(pairingToken).digest("hex");
  const [[session]] = await pool.query(
    `SELECT id, reference_point_id AS referencePointId
       FROM positioning_sessions
      WHERE pairing_token_hash=? AND mode='CALIBRATION' AND expires_at > NOW()`,
    [hash],
  );
  if (!session) return res.status(401).json({ error: "invalid-or-expired-calibration-token" });
  const validation = validateWifiScan(measurements, { requireTimestamp: true });
  if (!validation.valid) return badRequest(res, validation.reason);
  for (const m of measurements) {
    await pool.query(
      `INSERT INTO wifi_access_points (bssid,ssid,building_id,floor_id,enabled,verification_status)
       VALUES (?, ?, (SELECT building_id FROM wifi_reference_points WHERE id=?),
               (SELECT floor_id FROM wifi_reference_points WHERE id=?),1,'calibration')
       ON DUPLICATE KEY UPDATE ssid=COALESCE(VALUES(ssid),ssid), enabled=1`,
      [m.bssid, m.ssid || null, session.referencePointId, session.referencePointId],
    );
    await pool.query(
      `INSERT INTO wifi_measurements (reference_point_id,bssid,rssi,frequency_mhz,scanned_at,synthetic)
       VALUES (?,?,?,?,?,0)`,
      [session.referencePointId,m.bssid,m.rssi,m.frequency ?? null,m.timestamp ? new Date(m.timestamp) : new Date()],
    );
  }
  await pool.query("UPDATE positioning_sessions SET last_seen_at=NOW() WHERE id=?", [session.id]);
  res.status(201).json({ referencePointId: session.referencePointId, inserted: measurements.length });
}));

api.get("/wifi/export", requireAdmin, wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT r.building_id AS buildingId, r.floor_id AS floorId, r.id AS referencePointId,
            r.name AS referenceName, r.indoor_x AS indoorX, r.indoor_y AS indoorY,
            m.bssid, m.rssi, m.frequency_mhz AS frequency, m.scanned_at AS timestamp, m.synthetic
       FROM wifi_measurements m JOIN wifi_reference_points r ON r.id=m.reference_point_id
      ORDER BY r.building_id, r.floor_id, r.name, m.scanned_at`,
  );
  res.json({ format: "campusnav-wifi-fingerprint-v1", records: rows });
}));

api.get("/wifi/export.csv", requireAdmin, wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT r.building_id, r.floor_id, r.id AS referencePointId,
            r.name AS referenceName, r.indoor_x AS indoorX, r.indoor_y AS indoorY,
            m.bssid, m.rssi, m.frequency_mhz AS frequency, m.scanned_at AS timestamp, m.synthetic
       FROM wifi_measurements m JOIN wifi_reference_points r ON r.id=m.reference_point_id
      ORDER BY r.building_id, r.floor_id, r.name, m.scanned_at`,
  );
  const escapeCsv = (v) => {
    if (v == null) return "";
    const s = String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const columns = ["buildingId","floorId","referencePointId","referenceName","indoorX","indoorY","bssid","rssi","frequency","timestamp","synthetic"];
  const lines = [
    columns.join(","),
    ...rows.map((r) => [r.building_id,r.floor_id,r.referencePointId,r.referenceName,r.indoorX,r.indoorY,r.bssid,r.rssi,r.frequency,r.timestamp,r.synthetic].map(escapeCsv).join(",")),
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(lines.join("\r\n"));
}));

api.post("/wifi/import", requireAdmin, wrap(async (req, res) => {
  const records = req.body?.records;
  const csv = req.body?.csv;
  if (!Array.isArray(records) && typeof csv !== "string") return badRequest(res, "provide records array or csv string");

  let parsed = records;
  if (parsed === undefined) {
    try {
      parsed = parseCsv(csv);
    } catch (error) {
      return badRequest(res, error.message);
    }
  }
  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 1000) {
    return badRequest(res, "records must contain 1 to 1000 measurements");
  }

  const normalized = parsed.map((record) => {
    const measurement = {
      referencePointId: record?.referencePointId || record?.reference_point_id,
      bssid: typeof record?.bssid === "string" ? record.bssid.toUpperCase() : record?.bssid,
      ssid: record?.ssid || null,
      rssi: Number(record?.rssi),
      frequency: record?.frequency ?? record?.frequency_mhz ?? null,
      timestamp: record?.timestamp ? new Date(record.timestamp) : new Date(),
      synthetic: ["1", "true"].includes(String(record?.synthetic).toLowerCase()),
    };
    if (!isId(measurement.referencePointId) || (measurement.ssid && String(measurement.ssid).length > 100) ||
        !Number.isFinite(measurement.timestamp.getTime())) return { valid: false, reason: "invalid-record" };
    const validation = validateWifiScan([{ bssid: measurement.bssid, rssi: measurement.rssi }]);
    if (!validation.valid) return validation;
    if (measurement.frequency != null) {
      measurement.frequency = Number(measurement.frequency);
      if (!Number.isInteger(measurement.frequency) || measurement.frequency < 200 || measurement.frequency > 8000) {
        return { valid: false, reason: "invalid-frequency" };
      }
    }
    return { valid: true, measurement };
  });
  const invalid = normalized.findIndex((entry) => !entry.valid);
  if (invalid >= 0) return badRequest(res, `invalid Wi-Fi import row ${invalid + 1}: ${normalized[invalid].reason}`);
  const ready = normalized.map((entry) => entry.measurement);
  const referenceIds = [...new Set(ready.map((measurement) => measurement.referencePointId))];
  const [references] = await pool.query(
    `SELECT id FROM wifi_reference_points WHERE id IN (${referenceIds.map(() => "?").join(",")})`,
    referenceIds,
  );
  const knownReferences = new Set(references.map((reference) => reference.id));
  const unknown = referenceIds.find((id) => !knownReferences.has(id));
  if (unknown) return res.status(404).json({ error: "reference-point-not-found", referencePointId: unknown });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const measurement of ready) {
      await connection.query(
        `INSERT INTO wifi_access_points (bssid,ssid,building_id,floor_id,enabled,verification_status)
         VALUES (?, ?, (SELECT building_id FROM wifi_reference_points WHERE id=?),
                 (SELECT floor_id FROM wifi_reference_points WHERE id=?),1,'calibration')
         ON DUPLICATE KEY UPDATE ssid=COALESCE(VALUES(ssid),ssid), enabled=1`,
        [measurement.bssid, measurement.ssid, measurement.referencePointId, measurement.referencePointId],
      );
      await connection.query(
        `INSERT INTO wifi_measurements
          (reference_point_id,bssid,rssi,frequency_mhz,scanned_at,synthetic)
         VALUES (?,?,?,?,?,?)`,
        [measurement.referencePointId, measurement.bssid, measurement.rssi,
          measurement.frequency, measurement.timestamp, measurement.synthetic ? 1 : 0],
      );
    }
    await connection.commit();
    res.status(201).json({ imported: ready.length, synthetic: ready.filter((row) => row.synthetic).length, skipped: 0 });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

api.post("/qr/generate", requireAdmin, wrap(async (req, res) => {
  const { value, format = "svg" } = req.body ?? {};
  const label = typeof req.body?.label === "string" ? req.body.label.trim() : "CampusNav location";
  if (!isId(value)) return badRequest(res, "value must be a supported navigation node id");
  if (typeof label !== "string" || !label.trim() || label.length > 120) return badRequest(res, "label must contain 1 to 120 characters");
  if (!["svg", "png"].includes(format)) return badRequest(res, "format must be svg or png");
  const [[node]] = await pool.query(
    `SELECT id, 'indoor' AS locationType FROM nodes WHERE id=?
     UNION ALL SELECT id, 'outdoor' AS locationType FROM outdoor_nodes WHERE id=? LIMIT 1`,
    [value, value],
  );
  if (!node) return res.status(404).json({ error: "navigation-node-not-found" });
  const result = await generateQr(value, format, process.env.APP_PUBLIC_URL);
  if (result.error) return res.status(503).json({ error: result.error });
  const id = `QR_${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`;
  await pool.query(
    `INSERT IGNORE INTO qr_checkpoints_v2
      (id,node_id,outdoor_node_id,public_url,label,active)
     VALUES (?,?,?,?,?,1)`,
    [id, node.locationType === "indoor" ? value : null, node.locationType === "outdoor" ? value : null, result.url, label],
  );
  res.status(201).json({ id, label, ...result });
}));

api.get("/qr/checkpoints", wrap(async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT id, node_id AS nodeId, outdoor_node_id AS outdoorNodeId,
            public_url AS publicUrl, label, active
       FROM qr_checkpoints_v2 WHERE active=1 ORDER BY label`,
  );
  res.json(rows);
}));

api.get("/qr/checkpoints/:id", wrap(async (req, res) => {
  if (!isId(req.params.id)) return badRequest(res, "QR checkpoint id must be valid");
  const [[row]] = await pool.query(
    `SELECT id, node_id AS nodeId, outdoor_node_id AS outdoorNodeId,
            public_url AS publicUrl, label
       FROM qr_checkpoints_v2 WHERE id=? AND active=1`,
    [req.params.id],
  );
  if (!row) return res.status(404).json({ error: "qr-checkpoint-not-found" });
  res.json(row);
}));
