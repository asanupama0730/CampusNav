import assert from "node:assert/strict";
import test from "node:test";
import { vectorFloor, vectorTrace } from "../src/utils/vectorPlans.js";
import {
  covered,
  coordinate,
  roads,
  landmarks,
  approach,
  progress,
  outsideCount,
} from "../src/utils/geography.js";
import floors from "../public/demo-data/floors.json" with { type: "json" };
import graph from "../public/demo-data/graph.json" with { type: "json" };
function inside(x, y, poly) {
  let hits = 0;
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = poly[i],
      [c, d] = poly[(i + 1) % poly.length];
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hits++;
  }
  return hits % 2 === 1;
}
test("Traced corridors contain every rendered edge without room crossings", () => {
  const errors = new Set();
  for (const floor of floors.filter((f) => f.mapImage).map(vectorFloor)) {
    const nodes = Object.fromEntries(floor.nodes.map((n) => [n.id, n]));
    for (const { from, to } of graph.edges) {
      if (!nodes[from] || !nodes[to]) continue;
      const pts = vectorTrace(floor, [nodes[from], nodes[to]]);
      for (let i = 1; i < pts.length; i++)
        for (let j = 0; j <= 100; j++) {
          const { x, y } = pts[i - 1],
            p = pts[i],
            a = x + ((p.x - x) * j) / 100,
            b = y + ((p.y - y) * j) / 100;
          const shapes = floor.shapes.filter((s) => inside(a, b, s.pts));
          if (!shapes.length || shapes.some((s) => !["corridor", "hall"].includes(s.type)))
            errors.add(from + " " + to + " " + shapes.map((s) => s.label).join("/"));
        }
    }
  }
  assert.deepEqual([...errors], []);
});
test("Coverage includes Hostel and both OSM access junctions, rejects distant GPS after two fixes", () => {
  const p = (point) => ({ ...coordinate(point), accuracy: 4, timestamp: Date.now() });
  const destination = { id: "O_ADMIN", point: coordinate(landmarks.O_ADMIN) };
  for (const point of [roads[3][8], roads[3][9], roads[3][10], roads[3][11]]) {
    assert.ok(covered(p(point)));
    assert.ok(approach(p(point), destination));
  }
  assert.ok(covered(p(landmarks.O_HOSTEL)));
  assert.equal(outsideCount(1, p(roads[3][8])), 0);
  assert.equal(outsideCount(1, p([12, 75])), 2);
  assert.equal(outsideCount(1, { ...p([12, 75]), accuracy: 100 }), 0);
});

test("Arrival needs repeat precise road endpoint evidence, not proximity to a building centre", () => {
  const target = { id: "O_ADMIN", point: coordinate(landmarks.O_ADMIN) };
  const timestamp = Date.now() - 4500;
  const p = { ...coordinate(roads[1][4]), accuracy: 4, timestamp };
  const endpoint = approach(p, target).line.at(-1);
  const first = progress(null, { ...p, ...coordinate(endpoint) }, target);
  assert.equal(first.arrived, false);
  const second = progress(first, { ...p, ...coordinate(endpoint), timestamp: Date.now() }, target);
  assert.equal(second.arrived, true);
});
