import { pool } from "../config/db.js";
import { OUTDOOR_MAP } from "../../../database/tools/source/data/extended-campus.js";

const ENTRANCE_NODE = "G_ENT";
const json = (v) => (typeof v === "string" ? JSON.parse(v) : v);   // MySQL returns parsed JSON, MariaDB returns text

const roomHit = (r) => ({
  type: "room", kind: r.kind, id: r.id, roomId: r.id, nodeId: r.node_id, floorId: r.floor_id,
  buildingId: r.building_id,
  title: r.number || r.name, alias: r.alias || "",
  subtitle: `${r.number ? "Classroom · " : ""}${r.building_name} · ${r.floor_name} · ${r.dept}`,
});
const personHit = (p) => ({
  type: "person", kind: "person", id: p.id, roomId: p.room_id, nodeId: p.node_id, floorId: p.floor_id, alias: "",
  buildingId: p.building_id,
  title: p.name, subtitle: `${p.role} · ${p.room_name} · ${p.building_name} · ${p.floor_name}`,
});

const ROOM_SQL = `SELECT r.id, r.name, r.number, r.floor_id, r.node_id, r.kind, r.dept, r.alias,
                         f.name AS floor_name, f.sort_order, f.building_id, b.name AS building_name
                    FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id`;
const PEOPLE_SQL = `SELECT p.id, p.name, p.role, p.email, p.room_id, r.node_id, r.floor_id, r.name AS room_name,
                           f.sort_order, f.building_id, f.name AS floor_name, b.name AS building_name
                      FROM people p JOIN rooms r ON r.id = p.room_id JOIN floors f ON f.id = r.floor_id
                      JOIN buildings b ON b.id = f.building_id`;

/** Every place grouped by floor (top floor first): feeds the From / To drop-downs. */
export async function getPlaces() {
  const [[floors], [rooms], [people], [ent], [outdoor]] = await Promise.all([
    pool.query("SELECT id, name, building_id FROM floors ORDER BY sort_order DESC"),
    pool.query(`${ROOM_SQL} ORDER BY f.sort_order DESC, r.name`),
    pool.query(`${PEOPLE_SQL} ORDER BY p.name`),
    pool.query("SELECT n.id, n.name, n.floor_id, n.building_id, f.name AS floor_name FROM nodes n JOIN floors f ON f.id = n.floor_id WHERE n.id = ?", [ENTRANCE_NODE]),
    pool.query("SELECT id, name, kind, building_id FROM outdoor_nodes ORDER BY name"),
  ]);
  const entrance = ent[0] && { type: "entrance", kind: "entrance", id: ent[0].id, roomId: null, nodeId: ent[0].id, floorId: ent[0].floor_id,
    buildingId: ent[0].building_id,
    title: ent[0].name || "Main Entrance", subtitle: ent[0].floor_name, alias: "gate door entry" };
  const groups = floors.map((f) => ({
    floorId: f.id, floorName: f.name, buildingId: f.building_id,
    items: [
      ...(entrance && entrance.floorId === f.id ? [entrance] : []),
      ...rooms.filter((r) => r.floor_id === f.id).map(roomHit),
      ...people.filter((p) => p.floor_id === f.id).map(personHit),
    ],
  }));
  const campusItems = outdoor.map((n) => ({
    type: "outdoor",
    kind: n.kind,
    id: n.id,
    roomId: null,
    nodeId: n.id,
    floorId: null,
    buildingId: n.building_id,
    title: n.name,
    subtitle: "Campus outdoor map",
    alias: `${n.name} ${n.kind} campus`,
  }));
  groups.push({ floorId: "CAMPUS", floorName: "Campus", buildingId: "CAMPUS", items: campusItems });
  return groups;
}

/** SQL search: every word must appear somewhere in the place's name, number, floor, department or aliases. */
export async function searchPlaces(text) {
  const rawTokens = String(text).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  const wantsClassrooms = rawTokens.some((t) => t === "classroom" || t === "classrooms");
  const searchTokens = rawTokens.filter((t) => t !== "classroom" && t !== "classrooms");
  const synonyms = { laboratory: "lab", laboratories: "lab" };
  const tokens = searchTokens
    .map((t) => `%${(synonyms[t] || t).slice(0, 30).replace(/[\\%_]/g, "\\$&")}%`);
  if (!tokens.length && !wantsClassrooms) return [];
  if (!tokens.length) {
    const [rooms] = await pool.query(
      `${ROOM_SQL} WHERE r.name REGEXP '^[A-Z][0-9]{3}$' OR r.number REGEXP '^[A-Z][0-9]{3}$' LIMIT 20`,
    );
    return rooms.map(roomHit).slice(0, 8);
  }
  const roomWhere = tokens.map(() => "LOWER(CONCAT_WS(' ', r.number, r.name, r.kind, f.name, b.name, r.dept, r.alias)) LIKE ?").join(" AND ");
  const classroomWhere = wantsClassrooms ? " AND (r.name REGEXP '^[A-Z][0-9]{3}$' OR r.number REGEXP '^[A-Z][0-9]{3}$')" : "";
  const personWhere = tokens.map(() => "LOWER(CONCAT_WS(' ', p.name, p.role, r.name, f.name, b.name)) LIKE ?").join(" AND ");
  const [[rooms], [people], [outdoor]] = await Promise.all([
    pool.query(`${ROOM_SQL} WHERE ${roomWhere}${classroomWhere} LIMIT 20`, tokens),
    pool.query(`${PEOPLE_SQL} WHERE ${personWhere} LIMIT 20`, tokens),
    pool.query(
      `SELECT id, name, kind, building_id AS buildingId
         FROM outdoor_nodes
        WHERE ${tokens.map(() => "LOWER(CONCAT_WS(' ', name, kind, building_id)) LIKE ?").join(" AND ")}
        LIMIT 20`,
      tokens,
    ),
  ]);
  const first = String(text).trim().toLowerCase().split(/\s+/)[0];
  const ranked = [
    ...rooms.map((r) => ({ hit: roomHit(r), rank: (r.number || r.name).toLowerCase().startsWith(first) ? 0 : 1 })),
    ...people.map((p) => ({ hit: personHit(p), rank: 0.5 })),
    ...outdoor.map((n) => ({ hit: {
      type: "outdoor", kind: n.kind, id: n.id, roomId: null, nodeId: n.id,
      floorId: null, buildingId: n.buildingId, title: n.name,
      subtitle: "Campus outdoor map", alias: `${n.name} ${n.kind} campus`,
    }, rank: n.name.toLowerCase().startsWith(first) ? 0 : 0.75 })),
  ];
  return ranked.sort((a, b) => a.rank - b.rank).map((x) => x.hit)
    .filter((hit) => !wantsClassrooms || (hit.type === "room" && /^[A-Z]\d{3}$/.test(hit.title)))
    .slice(0, 8);
}

export async function getFaculty() {
  const [[people], [staff]] = await Promise.all([
    pool.query(`${PEOPLE_SQL} ORDER BY p.name`),
    pool.query(`${ROOM_SQL} WHERE r.name LIKE '%staffroom%' ORDER BY f.sort_order DESC, r.name`),
  ]);
  return [
    ...people.map((p) => ({ ...personHit(p), kind: "person", name: p.name, role: p.role, roomName: p.room_name, email: p.email ?? undefined })),
    ...staff.map((r) => ({ ...roomHit(r), kind: "staffroom", name: r.name, role: `Staff room · ${r.dept}`, roomName: r.floor_name })),
  ];
}

/** Digital maps: floors with their drawn shapes and walkable nodes. */
export async function getFloors(buildingId) {
  const floorQuery = buildingId
    ? "SELECT f.id, f.name, f.short_name, f.dept, f.width, f.height, f.font_size, f.building_id, b.name AS building_name, f.verification_status, f.map_image FROM floors f JOIN buildings b ON b.id=f.building_id WHERE f.building_id=? ORDER BY f.sort_order"
    : "SELECT f.id, f.name, f.short_name, f.dept, f.width, f.height, f.font_size, f.building_id, b.name AS building_name, f.verification_status, f.map_image FROM floors f JOIN buildings b ON b.id=f.building_id ORDER BY f.sort_order";
  const floorArgs = buildingId ? [buildingId] : [];
  const [[floors], [shapes], [nodes]] = await Promise.all([
    pool.query(floorQuery, floorArgs),
    pool.query("SELECT floor_id, type, label, x, y, w, h, points, path_d, label_x, label_y, room_id FROM floor_shapes ORDER BY floor_id, seq"),
    pool.query("SELECT id, floor_id, building_id, x, y, name, kind, via, via_type FROM nodes"),
  ]);
  return floors.map((f) => ({
    id: f.id, name: f.name, short: f.short_name, dept: f.dept, w: f.width, h: f.height, fs: f.font_size,
    buildingName: f.building_name, mapImage: f.map_image,
    buildingId: f.building_id, verificationStatus: f.verification_status,
    shapes: shapes.filter((s) => s.floor_id === f.id).map((s) => {
      const o = { type: s.type, label: s.label, lx: Number(s.label_x), ly: Number(s.label_y) };
      if (s.points) o.pts = json(s.points);
      else if (s.path_d) o.d = s.path_d;
      else Object.assign(o, { x: Number(s.x), y: Number(s.y), w: Number(s.w), h: Number(s.h) });
      if (s.room_id) o.roomId = s.room_id;
      return o;
    }),
    nodes: nodes.filter((n) => n.floor_id === f.id).map((n) => ({
      id: n.id, floorId: n.floor_id, x: Number(n.x), y: Number(n.y),
      ...(n.name && { name: n.name }), ...(n.kind && { kind: n.kind }), ...(n.via && { via: n.via, viaType: n.via_type }),
    })),
  }));
}

export async function getBuildings() {
  const [[rows], [geofences]] = await Promise.all([
    pool.query(
    `SELECT b.id, b.name, b.short_name AS shortName, b.building_type AS buildingType,
            b.verification_status AS verificationStatus,
            COUNT(DISTINCT f.id) AS floorCount
       FROM buildings b
       LEFT JOIN floors f ON f.building_id = b.id
      GROUP BY b.id, b.name, b.short_name, b.building_type, b.verification_status
      ORDER BY b.id`,
    ),
    pool.query("SELECT building_id AS buildingId, boundary FROM building_geofences"),
  ]);
  const boundaryByBuilding = new Map(geofences.map((entry) => [
    entry.buildingId,
    entry.boundary == null ? null : json(entry.boundary),
  ]));
  return rows.map((b) => ({
    ...b,
    floorCount: Number(b.floorCount),
    geographicBoundary: boundaryByBuilding.get(b.id) ?? null,
  }));
}

export async function getBuildingFloors(buildingId) {
  const [rows] = await pool.query(
    `SELECT id, name, short_name AS shortName, dept, verification_status AS verificationStatus
       FROM floors WHERE building_id=? ORDER BY sort_order`,
    [buildingId],
  );
  return rows;
}

export async function getOutdoorMap() {
  const [[nodes], [edges], [entrances]] = await Promise.all([
    pool.query(
      `SELECT id, kind, name, schematic_x AS x, schematic_y AS y,
              latitude, longitude, verification_status AS verificationStatus,
              building_id AS buildingId
         FROM outdoor_nodes`,
    ),
    pool.query(
      `SELECT from_id AS fromId, to_id AS toId, distance, edge_type AS type,
              \`accessible\`, verification_status AS verificationStatus
         FROM outdoor_edges`,
    ),
    pool.query(
      `SELECT id, building_id AS buildingId, floor_id AS floorId,
              indoor_node_id AS indoorNodeId, outdoor_node_id AS outdoorNodeId,
              name, verification_status AS verificationStatus
         FROM building_entrances`,
    ),
  ]);
  return {
    ...OUTDOOR_MAP,
    mode: "SCHEMATIC",
    geographicAlignment: "pending-survey",
    nodes: nodes.map((n) => ({
      ...n,
      x: n.x == null ? null : Number(n.x),
      y: n.y == null ? null : Number(n.y),
      latitude: n.latitude == null ? null : Number(n.latitude),
      longitude: n.longitude == null ? null : Number(n.longitude),
    })),
    edges: edges.map((e) => ({ ...e, distance: Number(e.distance), accessible: !!e.accessible })),
    entrances,
  };
}
