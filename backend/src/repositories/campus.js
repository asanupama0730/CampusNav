import { pool } from "../config/db.js";

const ENTRANCE_NODE = "G_ENT";
const json = (v) => (typeof v === "string" ? JSON.parse(v) : v);   // MySQL returns parsed JSON, MariaDB returns text

const roomHit = (r) => ({
  type: "room", kind: r.kind, id: r.id, roomId: r.id, nodeId: r.node_id, floorId: r.floor_id,
  title: r.number || r.name, alias: r.alias || "",
  subtitle: `${r.number ? "Classroom · " : ""}${r.floor_name} · ${r.dept}`,
});
const personHit = (p) => ({
  type: "person", kind: "person", id: p.id, roomId: p.room_id, nodeId: p.node_id, floorId: p.floor_id, alias: "",
  title: p.name, subtitle: `${p.role} · ${p.room_name}`,
});

const ROOM_SQL = `SELECT r.id, r.name, r.number, r.floor_id, r.node_id, r.kind, r.dept, r.alias, f.name AS floor_name, f.sort_order
                  FROM rooms r JOIN floors f ON f.id = r.floor_id`;
const PEOPLE_SQL = `SELECT p.id, p.name, p.role, p.email, p.room_id, r.node_id, r.floor_id, r.name AS room_name, f.sort_order
                    FROM people p JOIN rooms r ON r.id = p.room_id JOIN floors f ON f.id = r.floor_id`;

/** Every place grouped by floor (top floor first): feeds the From / To drop-downs. */
export async function getPlaces() {
  const [[floors], [rooms], [people], [ent]] = await Promise.all([
    pool.query("SELECT id, name FROM floors ORDER BY sort_order DESC"),
    pool.query(`${ROOM_SQL} ORDER BY f.sort_order DESC, r.name`),
    pool.query(`${PEOPLE_SQL} ORDER BY p.name`),
    pool.query("SELECT n.id, n.name, n.floor_id, f.name AS floor_name FROM nodes n JOIN floors f ON f.id = n.floor_id WHERE n.id = ?", [ENTRANCE_NODE]),
  ]);
  const entrance = ent[0] && { type: "entrance", kind: "entrance", id: ent[0].id, roomId: null, nodeId: ent[0].id, floorId: ent[0].floor_id,
    title: ent[0].name || "Main Entrance", subtitle: ent[0].floor_name, alias: "gate door entry" };
  return floors.map((f) => ({
    floorId: f.id, floorName: f.name,
    items: [
      ...(entrance && entrance.floorId === f.id ? [entrance] : []),
      ...rooms.filter((r) => r.floor_id === f.id).map(roomHit),
      ...people.filter((p) => p.floor_id === f.id).map(personHit),
    ],
  }));
}

/** SQL search: every word must appear somewhere in the place's name, number, floor, department or aliases. */
export async function searchPlaces(text) {
  const tokens = String(text).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5).map((t) => `%${t.slice(0, 30).replace(/[\\%_]/g, "\\$&")}%`);
  if (!tokens.length) return [];
  const roomWhere = tokens.map(() => "LOWER(CONCAT_WS(' ', r.number, r.name, f.name, r.dept, r.alias)) LIKE ?").join(" AND ");
  const personWhere = tokens.map(() => "LOWER(CONCAT_WS(' ', p.name, p.role, r.name)) LIKE ?").join(" AND ");
  const [[rooms], [people]] = await Promise.all([
    pool.query(`${ROOM_SQL} WHERE ${roomWhere} LIMIT 20`, tokens),
    pool.query(`${PEOPLE_SQL} WHERE ${personWhere} LIMIT 20`, tokens),
  ]);
  const first = String(text).trim().toLowerCase().split(/\s+/)[0];
  const ranked = [
    ...rooms.map((r) => ({ hit: roomHit(r), rank: (r.number || r.name).toLowerCase().startsWith(first) ? 0 : 1 })),
    ...people.map((p) => ({ hit: personHit(p), rank: 0.5 })),
  ];
  return ranked.sort((a, b) => a.rank - b.rank).map((x) => x.hit).slice(0, 8);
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
export async function getFloors() {
  const [[floors], [shapes], [nodes]] = await Promise.all([
    pool.query("SELECT id, name, short_name, dept, width, height, font_size FROM floors ORDER BY sort_order"),
    pool.query("SELECT floor_id, type, label, x, y, w, h, points, path_d, label_x, label_y, room_id FROM floor_shapes ORDER BY floor_id, seq"),
    pool.query("SELECT id, floor_id, x, y, name, kind, via, via_type FROM nodes"),
  ]);
  return floors.map((f) => ({
    id: f.id, name: f.name, short: f.short_name, dept: f.dept, w: f.width, h: f.height, fs: f.font_size,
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
