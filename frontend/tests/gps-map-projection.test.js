import assert from "node:assert/strict";
import test from "node:test";
import { projectGpsToMap } from "../src/utils/gpsMapProjection.js";

test("projects the supplied campus coordinates onto their map areas", () => {
  const anchors = [
    [{ lat: 13.2541, lng: 74.7845 }, { x: 710, y: 185 }],
    [{ lat: 13.2548, lng: 74.7851 }, { x: 510, y: 430 }],
    [{ lat: 13.2538, lng: 74.7836 }, { x: 880, y: 135 }],
  ];
  for (const [position, expected] of anchors) {
    const projected = projectGpsToMap(position, 1020, 768);
    assert.ok(projected);
    assert.ok(Math.abs(projected.x - expected.x) < 0.001);
    assert.ok(Math.abs(projected.y - expected.y) < 0.001);
  }
});

test("rejects invalid and off-map coordinates", () => {
  assert.equal(projectGpsToMap({ lat: Number.NaN, lng: 74.7845 }, 1020, 768), null);
  assert.equal(projectGpsToMap({ lat: 12, lng: 73 }, 1020, 768), null);
});
