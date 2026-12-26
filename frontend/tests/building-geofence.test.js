import assert from "node:assert/strict";
import test from "node:test";
import { isInsideBuildingBoundary } from "../src/utils/buildingGeofence.js";

const boundary = [
  [13.25, 74.78],
  [13.25, 74.79],
  [13.26, 74.79],
  [13.26, 74.78],
];

test("building boundary includes points inside and excludes points outside", () => {
  assert.equal(isInsideBuildingBoundary({ lat: 13.255, lng: 74.785 }, boundary), true);
  assert.equal(isInsideBuildingBoundary({ lat: 13.27, lng: 74.785 }, boundary), false);
});

test("invalid or missing boundaries never claim a building", () => {
  assert.equal(isInsideBuildingBoundary({ lat: 13.255, lng: 74.785 }, null), false);
  assert.equal(isInsideBuildingBoundary({ lat: Number.NaN, lng: 74.785 }, boundary), false);
  assert.equal(isInsideBuildingBoundary({ lat: 13.255, lng: 74.785 }, [[0, 0], [1, 1]]), false);
});
