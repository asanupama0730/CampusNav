import { pool } from "../config/db.js";

/**
 * The walking graph lives in MySQL (nodes + edges). It is read into memory so every route request is fast.
 * Reloaded at start-up, and every GRAPH_REFRESH_SECONDS if set, so edits made in MySQL show up without a restart.
 */
let cache = null;

export async function loadGraph() {
  const [[floors], [nodes], [edges], [beacons]] = await Promise.all([
    pool.query("SELECT id, name, short_name AS short FROM floors ORDER BY sort_order"),
    pool.query("SELECT id, floor_id AS floorId, x, y, name, kind, via, via_type AS viaType FROM nodes"),
    pool.query("SELECT from_id AS `from`, to_id AS `to`, distance, type, step_free AS stepFree FROM edges"),
    pool.query("SELECT id, node_id AS nodeId FROM beacons"),
  ]);
  const nodeList = nodes.map((n) => ({ ...n, x: Number(n.x), y: Number(n.y), name: n.name ?? undefined, via: n.via ?? undefined, viaType: n.viaType ?? undefined }));
  cache = {
    floors,
    nodes: nodeList,
    nodeMap: Object.fromEntries(nodeList.map((n) => [n.id, n])),
    edges: edges.map((e) => ({ from: e.from, to: e.to, type: e.type, distance: Number(e.distance), accessible: !!e.stepFree })),
    beacons: Object.fromEntries(beacons.map((b) => [b.id, b.nodeId])),
  };
  return cache;
}

export function graph() {
  if (!cache) throw new Error("Graph not loaded yet");
  return cache;
}
