// Repeatable migration: Admin Block records are preserved; extension geometry and paths are refreshed.
import "dotenv/config";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { dbConfig } from "../src/config/db.js";
import { BUILDING_FLOORS, MECHANICAL_FLOORS, OUTDOOR_FACILITIES, OUTDOOR_EDGES } from "../../database/tools/source/data/extended-campus.js";

const dbName = dbConfig.database;
const migrationSql = ["001_extension.sql", "002_building_geofences.sql"].map((file) =>
  readFileSync(new URL(`../../database/migrations/${file}`, import.meta.url), "utf8")
    .replace(/USE campusnav;/g, `USE \`${dbName}\`;`),
);

const conn = await mysql.createConnection({ ...dbConfig, database: undefined, multipleStatements: true });
let transactionStarted = false;

async function hasColumn(table, column) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, table, column],
  );
  return rows.length > 0;
}

try {
  for (const sql of migrationSql) await conn.query(sql);

  if (!(await hasColumn("floors", "building_id"))) {
    await conn.query("ALTER TABLE floors ADD COLUMN building_id VARCHAR(16) NULL AFTER id");
  }
  if (!(await hasColumn("floors", "verification_status"))) {
    await conn.query("ALTER TABLE floors ADD COLUMN verification_status VARCHAR(20) NOT NULL DEFAULT 'verified' AFTER sort_order");
  }
  if (!(await hasColumn("floors", "map_image"))) {
    await conn.query("ALTER TABLE floors ADD COLUMN map_image VARCHAR(180) NULL AFTER verification_status");
  }
  if (!(await hasColumn("rooms", "verification_status"))) {
    await conn.query("ALTER TABLE rooms ADD COLUMN verification_status VARCHAR(20) NOT NULL DEFAULT 'verified' AFTER alias");
  }
  if (!(await hasColumn("nodes", "building_id"))) {
    await conn.query("ALTER TABLE nodes ADD COLUMN building_id VARCHAR(16) NULL AFTER floor_id");
  }
  if (!(await hasColumn("gps_control_points", "outdoor_node_id"))) {
    await conn.query("ALTER TABLE gps_control_points ADD COLUMN outdoor_node_id VARCHAR(40) NULL AFTER longitude");
  }
  if (!(await hasColumn("positioning_sessions", "reference_point_id"))) {
    await conn.query("ALTER TABLE positioning_sessions ADD COLUMN reference_point_id VARCHAR(40) NULL AFTER mode");
  }
  if (!(await hasColumn("positioning_sessions", "last_position"))) {
    await conn.query("ALTER TABLE positioning_sessions ADD COLUMN last_position JSON NULL AFTER reference_point_id");
  }

  await conn.beginTransaction();
  transactionStarted = true;
  await conn.query("UPDATE floors SET building_id = 'ADMIN' WHERE building_id IS NULL");
  await conn.query("UPDATE nodes n JOIN floors f ON f.id = n.floor_id SET n.building_id = f.building_id");

  await conn.query(
    `INSERT IGNORE INTO buildings (id, name, short_name, building_type, verification_status) VALUES
      ('ADMIN','Admin Block','ADMIN','indoor','verified'),
      ('ECE','Electronics and Communication Department','ECE','indoor','provisional'),
      ('MECH','Civil and Mechanical Department','MECH','indoor','provisional'),
      ('CAMPUS','SMVITM Campus','Campus','outdoor','provisional')`,
  );

  const allFloors = [...BUILDING_FLOORS, ...MECHANICAL_FLOORS];
  const extensionFloorIds = allFloors.map((floor) => floor.id);
  if (extensionFloorIds.length) {
    await conn.query(
      `DELETE e FROM edges e
         LEFT JOIN nodes a ON a.id = e.from_id
         LEFT JOIN nodes b ON b.id = e.to_id
        WHERE a.floor_id IN (?) OR b.floor_id IN (?)`,
      [extensionFloorIds, extensionFloorIds],
    );
  }

  for (const [index, floor] of allFloors.entries()) {
    await conn.query(
      `INSERT INTO floors
        (id,name,short_name,dept,width,height,font_size,sort_order,building_id,verification_status,map_image)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), short_name=VALUES(short_name), dept=VALUES(dept),
         width=VALUES(width), height=VALUES(height), font_size=VALUES(font_size), sort_order=VALUES(sort_order),
         building_id=VALUES(building_id), verification_status=VALUES(verification_status), map_image=VALUES(map_image)`,
      [floor.id, floor.name, floor.short, floor.dept, floor.w, floor.h, floor.fs, 5 + index,
        floor.buildingId, floor.verificationStatus, floor.mapImage ?? null],
    );

    await conn.query("DELETE FROM floor_shapes WHERE floor_id=?", [floor.id]);

    const nodeKinds = new Map(floor.shapes
      .filter((shape) => typeof shape[shape.length - 1] === "string")
      .map((shape) => [shape[shape.length - 1], shape[0]]));
    for (const [key, value] of Object.entries(floor.nodes)) {
      const [x, y, name = null] = value;
      await conn.query(
        `INSERT INTO nodes
          (id,floor_id,building_id,x,y,name,kind,via,via_type)
         VALUES (?,?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE floor_id=VALUES(floor_id), building_id=VALUES(building_id),
           x=VALUES(x), y=VALUES(y), name=VALUES(name), kind=VALUES(kind), via=VALUES(via), via_type=VALUES(via_type)`,
        [`${floor.id}_${key}`, floor.id, floor.buildingId, x, y, name, nodeKinds.get(key) || (name ? "room" : null), null, null],
      );
    }

    for (const [seq, raw] of floor.shapes.entries()) {
      const [type, label, a, b, c, d, e] = raw;
      let shape = { type, label, lx:0, ly:0 };
      if (Array.isArray(a)) shape = { ...shape, pts:a, lx:b, ly:c, door:d };
      else if (typeof a === "string") shape = { ...shape, d:a, lx:b, ly:c, door:d };
      else shape = { ...shape, x:a, y:b, w:c, h:d, door:e, lx:a + c / 2, ly:b + d / 2 };

      let roomId = null;
      if (shape.door) {
        roomId = `${floor.buildingId}_${floor.id}_${shape.door}`;
        const nodeId = `${floor.id}_${shape.door}`;
        const kind = ["room","washroom","stairs","lift","hall","corridor"].includes(type) ? type : "room";
        await conn.query(
          `INSERT INTO rooms
            (id,name,number,floor_id,node_id,kind,dept,alias,verification_status)
           VALUES (?,?,?,?,?,?,?,?,?)
           ON DUPLICATE KEY UPDATE name=VALUES(name), number=VALUES(number), floor_id=VALUES(floor_id),
             node_id=VALUES(node_id), kind=VALUES(kind), dept=VALUES(dept), alias=VALUES(alias),
             verification_status=VALUES(verification_status)`,
          [roomId, label, type === "room" && /^([ABC]|B)\d{3}$/i.test(label) ? label : "", floor.id, nodeId, kind, floor.dept, "", "provisional"],
        );
      }

      const [existingShape] = await conn.query(
        "SELECT 1 FROM floor_shapes WHERE floor_id=? AND seq=? LIMIT 1",
        [floor.id, seq],
      );
      if (!existingShape.length) await conn.query(
        `INSERT IGNORE INTO floor_shapes
          (floor_id,seq,type,label,x,y,w,h,points,path_d,label_x,label_y,room_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          floor.id, seq, type, label,
          shape.x ?? null, shape.y ?? null, shape.w ?? null, shape.h ?? null,
          shape.pts ? JSON.stringify(shape.pts) : null, shape.d ?? null,
          shape.lx, shape.ly, roomId,
        ],
      );
    }

    for (const path of floor.paths) {
      const keys = path.split("-");
      for (let i = 0; i < keys.length - 1; i++) {
        const a = floor.nodes[keys[i]];
        const b = floor.nodes[keys[i + 1]];
        if (!a || !b) continue;
        const distance = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * floor.mpu * 10) / 10;
        const [existing] = await conn.query(
          "SELECT 1 FROM edges WHERE from_id=? AND to_id=? AND type='walk' LIMIT 1",
          [`${floor.id}_${keys[i]}`, `${floor.id}_${keys[i + 1]}`],
        );
        if (existing.length) continue;
        await conn.query(
          `INSERT IGNORE INTO edges (from_id,to_id,distance,type,step_free)
           VALUES (?,?,?,?,1)`,
          [`${floor.id}_${keys[i]}`, `${floor.id}_${keys[i + 1]}`, distance, "walk"],
        );
      }
    }
  }

  for (const facility of OUTDOOR_FACILITIES) {
    await conn.query(
      `INSERT IGNORE INTO outdoor_nodes
        (id,kind,name,schematic_x,schematic_y,verification_status,building_id,floor_id)
       VALUES (?,?,?,?,?, 'provisional',?,NULL)`,
      [facility.id, facility.kind, facility.name, facility.sx, facility.sy, facility.buildingId ?? "CAMPUS"],
    );
    await conn.query(
      "UPDATE outdoor_nodes SET name=?, schematic_x=?, schematic_y=?, building_id=? WHERE id=?",
      [facility.name, facility.sx, facility.sy, facility.buildingId ?? "CAMPUS", facility.id],
    );
  }

  const outdoorNodeIds = OUTDOOR_FACILITIES.map((facility) => facility.id);
  await conn.query(
    "DELETE FROM outdoor_edges WHERE from_id IN (?) OR to_id IN (?)",
    [outdoorNodeIds, outdoorNodeIds],
  );
  for (const [from, to, distance, type, accessible] of OUTDOOR_EDGES) {
    const [existing] = await conn.query(
      "SELECT 1 FROM outdoor_edges WHERE from_id=? AND to_id=? AND edge_type=? LIMIT 1",
      [from, to, type],
    );
    if (existing.length) continue;
    await conn.query(
      `INSERT IGNORE INTO outdoor_edges
        (from_id,to_id,distance,edge_type,\`accessible\`,verification_status)
       VALUES (?,?,?,?,?, 'provisional')`,
      [from, to, distance, type, accessible],
    );
  }

  const stairLinks = [
    ["ECG_S1", "EC1_S1", "ECE", "EC1", 14],
    ["EC1_S1", "EC2_S1", "ECE", "EC2", 14],
    ["EC1_S2", "EC2_S2", "ECE", "EC2", 14],
    ["MCG_S1", "MC1_S1", "MECH", "MC1", 14],
    ["MC1_S1", "MC2_S1", "MECH", "MC2", 14],
    ["MC1_S2", "MC2_S2", "MECH", "MC2", 14],
  ];
  for (const [from, to, buildingId, floorId, distance] of stairLinks) {
    const [existing] = await conn.query(
      "SELECT 1 FROM edges WHERE from_id=? AND to_id=? AND type='stairs' LIMIT 1",
      [from, to],
    );
    if (!existing.length) await conn.query(
      "INSERT INTO edges (from_id,to_id,distance,type,step_free) VALUES (?,?,?,?,0)",
      [from, to, distance, "stairs"],
    );
  }

  const entrances = [
    ["ENT_ADMIN", "ADMIN", "G", "G_ENT", "O_ADMIN", "Admin Block Entrance"],
    ["ENT_ECE", "ECE", "ECG", "ECG_ENT", "O_ECE", "ECE Block Entrance"],
    ["ENT_MECH", "MECH", "MCG", "MCG_ENT", "O_MECH", "Civil and Mechanical Block Entrance"],
  ];
  for (const [id, buildingId, floorId, indoorId, outdoorId, name] of entrances) {
    await conn.query(
      `INSERT IGNORE INTO building_entrances
        (id,building_id,floor_id,indoor_node_id,outdoor_node_id,name,verification_status)
       VALUES (?,?,?,?,?,?, 'provisional')`,
      [id, buildingId, floorId, indoorId, outdoorId, name],
    );
    for (const [from, to] of [[indoorId, outdoorId], [outdoorId, indoorId]]) {
      const [existing] = await conn.query(
        "SELECT 1 FROM navigation_edges WHERE from_id=? AND to_id=? LIMIT 1",
        [from, to],
      );
      if (!existing.length) await conn.query(
        `INSERT INTO navigation_edges
          (from_id,to_id,distance,type,step_free,building_id,floor_id,verification_status)
         VALUES (?,?,?,?,1,?,?, 'provisional')`,
        [from, to, 12, "building_exit", buildingId, floorId],
      );
    }
  }

  const [[counts]] = await conn.query(
    `SELECT
      (SELECT COUNT(*) FROM buildings) AS buildings,
      (SELECT COUNT(*) FROM floors) AS floors,
      (SELECT COUNT(*) FROM rooms) AS rooms,
      (SELECT COUNT(*) FROM nodes) AS nodes,
      (SELECT COUNT(*) FROM edges) AS edges,
      (SELECT COUNT(*) FROM outdoor_nodes) AS outdoor_nodes,
      (SELECT COUNT(*) FROM outdoor_edges) AS outdoor_edges,
      (SELECT COUNT(*) FROM wifi_reference_points) AS wifi_reference_points,
      (SELECT COUNT(*) FROM wifi_measurements) AS wifi_measurements`,
  );
  await conn.commit();
  transactionStarted = false;
  console.log(`Migration complete for "${dbName}".`);
  console.log(JSON.stringify(counts));
} catch (err) {
  if (transactionStarted) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error("Migration rollback failed:", rollbackError.message);
    }
  }
  console.error(`Migration failed for "${dbName}":`, err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
