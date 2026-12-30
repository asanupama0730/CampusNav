import test from "node:test";
import assert from "node:assert/strict";
import { roads, coordinate, targetFor, approach, sitesFor, mappedSegments, match, obstacles } from "../src/utils/geography.js";
import outdoor from "../public/demo-data/outdoor.json" with { type: "json" };
import { isInsideBuildingBoundary as inside } from "../src/utils/buildingGeofence.js";

test("all non-junction destinations have provisional road approaches, never automatic doors", () => {
  const places = outdoor.nodes.filter(n => n.kind !== "junction");
  assert.equal(places.length, 13);
  const start = { ...coordinate(roads[1][3]), accuracy: 3, timestamp: Date.now() };
  for (const {id} of places) {
    const target = targetFor({nodeId:id}, []);
    assert.ok(target?.estimated, id);
    const leg = approach(start, target);
    assert.ok(leg, id);
    for (const [i, point] of leg.line.entries()) {
      assert.ok(match(coordinate(point), mappedSegments).distance < 0.01);
      if (!i) continue;
      const prev = leg.line[i-1];
      const mid = coordinate(point.map((v,j) => (v+prev[j])/2));
      assert.ok(match(mid, mappedSegments).distance < 0.01);
      assert.ok(!obstacles.some(poly => inside(mid, poly)));
    }
  }
  assert.ok(sitesFor([]).every(s => !s.polygon && !s.entrance));
});

test("road through the parking footprint is excluded", () => {
  const [a,b] = roads[2];
  assert.ok(!mappedSegments.some(([u,v]) => u === a && v === b));
});
