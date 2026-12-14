import test from "node:test";
import assert from "node:assert/strict";
import { validateGpsReading, GpsFilter, distanceBetweenGps } from "../src/services/gps.js";

test("GPS validation accepts a real range and rejects invalid coordinates", () => {
  assert.equal(validateGpsReading({ lat: 13.3, lng: 74.7, accuracy: 8 }).valid, true);
  assert.equal(validateGpsReading({ lat: 91, lng: 74.7, accuracy: 8 }).valid, false);
  assert.equal(validateGpsReading({ lat: 13.3, lng: 74.7, accuracy: -1 }).valid, false);
});

test("GPS filter preserves raw and accepts a movement threshold", () => {
  const filter = new GpsFilter({ alpha: 0.5, movementThresholdM: 1 });
  assert.equal(filter.update({ lat: 13.3, lng: 74.7 }).accepted, true);
  assert.equal(filter.update({ lat: 13.30001, lng: 74.70001 }).accepted, true);
  const stop = filter.update({ lat: 13.30001, lng: 74.70001 });
  assert.equal(stop.accepted, false);
});

test("Haversine returns a small distance for nearby points", () => {
  const d = distanceBetweenGps({ lat: 13.3, lng: 74.7 }, { lat: 13.3001, lng: 74.7001 });
  assert.ok(d > 10 && d < 20);
});
