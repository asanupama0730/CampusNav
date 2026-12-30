import test from "node:test";
import assert from "node:assert/strict";
import {
  approach,
  coordinate,
  describe,
  fresh,
  gpsError,
  landmarks,
  match,
  progress,
  roads,
  valid,
} from "../src/utils/geography.js";
import { transition, checkpoint } from "../src/utils/transitions.js";
import { traceCorridors } from "../src/utils/corridors.js";

const sample = (point, accuracy = 3) => ({ ...coordinate(point), accuracy, timestamp: Date.now() });
const target = { id: "O_ADMIN", point: coordinate(landmarks.O_ADMIN) };
test("raw location validity, errors, stale and outside fixes", () => {
  const p = sample(roads[1][3]);
  assert.ok(fresh(p));
  for (const x of [null, { lat: 91, lng: 1 }, { lat: 10, lng: -181 }, { lat: NaN, lng: 2 }]) assert.ok(!valid(x));
  assert.ok(!fresh({ ...p, timestamp: Date.now() - 18000 }));
  assert.match(gpsError(1), /denied/);
  assert.match(gpsError(3), /timed out/);
  assert.match(gpsError(2), /unavailable/);
  assert.equal(describe(sample([12, 75])), "Outside campus");
  for (const point of Object.values(landmarks)) assert.match(describe(sample(point)), /^Near/);
  assert.equal(approach(sample([12, 75]), target), null);
  assert.equal(approach(sample(roads[1][3], 35), target), null);
});
test("project to segment, never the centroid, reject distant fixes and footprint crossings", () => {
  const [a, b] = roads[1];
  const mid = a.map((x, i) => (x + b[i]) / 2);
  assert.ok(match(sample(mid)).distance < 0.01);
  const route = approach(sample(mid), target);
  assert.ok(route.distance > 0 && route.gap > 10);
  assert.notDeepEqual(route.line.at(-1), landmarks.O_ADMIN);
  assert.equal(approach(sample(landmarks.O_LIBRARY), target), null);
  const [x, y] = mid;
  const poly = [
    [x - 0.0001, y - 0.0001],
    [x + 0.0001, y - 0.0001],
    [x + 0.0001, y + 0.0001],
    [x - 0.0001, y + 0.0001],
  ];
  assert.equal(approach(sample(mid), target, [poly]), null);
});
test("progress filters jitter, shortens route, confirms deviations before rerouting", () => {
  const route = progress(null, sample(roads[1][1]), target);
  assert.equal(progress(route, sample(roads[1][1]), target), route);
  const later = progress(route, sample(roads[1][4]), target);
  assert.ok(later.distance < route.distance);
  const pending = progress(later, sample(roads[0][6]), target);
  assert.ok(pending.pending);
  const changed = progress(pending, sample(roads[0][7]), target);
  assert.ok(changed.rerouted);
  assert.notDeepEqual(changed.line, route.line);
});
test("controlled approach, ambiguous boundaries, noise, dwell and stable exit", () => {
  const site = {
    id: "ADMIN",
    entrance: { lat: 0, lng: 0 },
    polygon: [
      [0, -0.001],
      [0, 0.001],
      [0.001, 0.001],
      [0.001, -0.001],
    ],
  };
  let state = checkpoint(null, 0),
    now = 50000;
  function step(lat, accuracy = 3, sites = [site]) {
    now += 2000;
    state = transition(state, { lat, lng: 0, timestamp: now, accuracy }, sites, "ADMIN", now);
    return state.mode;
  }
  assert.equal(step(-0.001), "OUTDOOR");
  assert.equal(step(0.0001), "ENTRY_PENDING");
  assert.equal(step(-0.0001), "ENTRY_PENDING");
  assert.equal(step(0.0001, 50), "LOCATION_UNCERTAIN");
  assert.equal(step(0.0001, 3, [site, { ...site, id: "ECE" }]), "LOCATION_UNCERTAIN");
  step(-0.0001);
  step(0.00001);
  assert.equal(state.count, 0);
  step(0.0001);
  step(0.0001);
  assert.equal(step(0.0001), "INDOOR");
  assert.equal(step(-0.0002), "INDOOR");
  for (let i = 0; i < 5; i++) step(0.0001);
  assert.equal(step(-0.0002), "EXIT_PENDING");
  assert.equal(step(0.0001), "INDOOR");
  step(-0.0002);
  step(-0.0002);
  assert.equal(step(-0.0002), "OUTDOOR");
});
test("Civil approach bends are symmetric and keep the tutorial approach west of C004", () => {
  const nodes = [
    { id: "MCG_C1C", x: 610, y: 245 },
    { id: "MCG_TUT1", x: 745, y: 400 },
  ];
  assert.deepEqual(traceCorridors(nodes)[1], { x: 610, y: 400 });
  assert.deepEqual(traceCorridors(nodes), traceCorridors(nodes.reverse()).reverse());
});
