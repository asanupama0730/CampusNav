import test from "node:test";
import assert from "node:assert/strict";
import { dijkstra } from "../src/services/dijkstra.js";

// Sample graph from the project plan: A-B-C-E = 17 m, A-D-E = 23 m (no database needed)
const nodes = ["A", "B", "C", "D", "E", "Z"].map((id) => ({ id }));
const w = (from, to, distance) => ({ from, to, distance, type: "walk", accessible: true });
const edges = [w("A", "B", 5), w("B", "C", 8), w("C", "E", 4), w("A", "D", 9), w("D", "E", 14)];

test("Dijkstra finds the shortest path", () => {
  const r = dijkstra(nodes, edges, "A", "E");
  assert.deepEqual(r.nodeIds, ["A", "B", "C", "E"]); assert.equal(r.distance, 17);
});
test("same start and end", () => assert.equal(dijkstra(nodes, edges, "A", "A").distance, 0));
test("disconnected destination returns null", () => assert.equal(dijkstra(nodes, edges, "A", "Z"), null));
test("step-free filter removes non-accessible edges", () => {
  const e2 = [...edges, { from: "E", to: "Z", distance: 3, type: "stairs", accessible: false }];
  assert.ok(dijkstra(nodes, e2, "A", "Z"));
  assert.equal(dijkstra(nodes, e2, "A", "Z", { accessible: true }), null);
});
