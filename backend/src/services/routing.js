import { graph } from "./graph.js";
import { dijkstra } from "./dijkstra.js";
import { buildRoute } from "./directions.js";

/**
 * Normal route  = stairs only (lifts are ignored).
 * Step-free route = lifts only (stairs are ignored).
 * A normal route falls back to lifts only if no stairs route exists.
 */
export function findRoute({ startNodeId, endNodeId, accessible = false }) {
  const { nodes, edges, nodeMap, floors } = graph();
  if (!nodeMap[startNodeId] || !nodeMap[endNodeId]) return { found: false, reason: "unknown-node" };
  const r = accessible
    ? dijkstra(nodes, edges, startNodeId, endNodeId, { accessible: true })
    : dijkstra(nodes, edges.filter((e) => e.type !== "lift"), startNodeId, endNodeId) ||
      dijkstra(nodes, edges, startNodeId, endNodeId);
  return r ? buildRoute(r, nodeMap, floors) : { found: false, reason: "unreachable" };
}
