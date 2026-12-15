import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  BUILDING_FLOORS,
  MECHANICAL_FLOORS,
  OUTDOOR_FACILITIES,
  OUTDOOR_MAP,
} from "../../database/tools/source/data/extended-campus.js";

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  const name = String(url).split("/").pop();
  const body = await readFile(new URL(`../public/demo-data/${name}`, import.meta.url), "utf8");
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
};

const demo = await import("../src/services/demo.js");

test.after(() => {
  globalThis.fetch = originalFetch;
});

test("backend map sources retain plan images and routing geometry for extension floors", () => {
  for (const floor of [...BUILDING_FLOORS, ...MECHANICAL_FLOORS]) {
    if (["ECG", "EC1", "EC2", "MC1", "MC2"].includes(floor.id)) {
      assert.ok(floor.mapImage?.startsWith("/maps/"), `${floor.id} keeps its supplied plan image`);
    }
    assert.ok(floor.shapes.some((shape) => ["hall", "corridor"].includes(shape[0])), `${floor.id} has circulation geometry`);
  }

  assert.equal(OUTDOOR_MAP.mapImage, "/maps/campus-overview.jpeg");
  assert.ok(OUTDOOR_FACILITIES.every((facility) => Number.isFinite(facility.sx) && Number.isFinite(facility.sy)));
  assert.ok(OUTDOOR_FACILITIES.some((facility) => facility.id === "O_ADMIN"));
  assert.ok(OUTDOOR_FACILITIES.some((facility) => facility.id === "O_ECE"));
  assert.ok(OUTDOOR_FACILITIES.some((facility) => facility.id === "O_MECH"));
});

test("static snapshot includes supplied plan images and routing geometry", async () => {
  const floors = await demo.getFloors();
  assert.equal(floors.length, 11);
  assert.ok(floors.every((floor) => floor.shapes.length > 0 && floor.nodes.length > 0));
  for (const source of [...BUILDING_FLOORS, ...MECHANICAL_FLOORS]) {
    assert.equal(floors.find((floor) => floor.id === source.id)?.shapes.length, source.shapes.length, `${source.id} source geometry`);
  }
  assert.ok(floors.some((floor) => floor.buildingId === "ECE"));
  assert.ok(floors.some((floor) => floor.buildingId === "MECH"));
  const civilFloors = floors.filter((floor) => floor.buildingId === "MECH");
  assert.deepEqual(civilFloors.map((floor) => floor.id), ["MCG", "MC1", "MC2"]);
  assert.equal(civilFloors[0].mapImage, null, "ground floor uses the existing vector plan");
  assert.ok(civilFloors.slice(1).every((floor) => floor.mapImage?.startsWith("/maps/")), "both supplied Civil floor images are present");
  for (const id of ["ECG", "EC1", "EC2", "MC1", "MC2"]) {
    assert.ok(floors.find((floor) => floor.id === id)?.mapImage?.startsWith("/maps/"), `${id} supplied plan image`);
  }
  assert.ok(floors.filter((floor) => ["ECG", "EC1", "EC2", "MC1", "MC2"].includes(floor.id))
    .every((floor) => floor.shapes.some((shape) => Array.isArray(shape.pts) || shape.x != null)), "ECE and Civil/Mechanical plans are digitized");

  const outdoor = await demo.getOutdoorMap();
  assert.equal(outdoor.mode, "SCHEMATIC");
  assert.equal(outdoor.geographicAlignment, "pending-survey");
  assert.equal(outdoor.mapImage, "/maps/campus-overview.jpeg");
  assert.deepEqual([outdoor.width, outdoor.height], [1026, 768]);
  assert.ok(!outdoor.shapes, "campus image is not obscured by footprint boxes");
  assert.ok(outdoor.nodes.some((node) => node.id === "O_CANTEEN"));
  assert.ok(outdoor.nodes.some((node) => node.id === "O_ADMIN" && node.y === 390));
  assert.ok(outdoor.nodes.every((node) => node.latitude === null && node.longitude === null));
  assert.ok(outdoor.edges.every((edge) => edge.points?.length >= 3), "outdoor tracks retain curved map geometry");
  for (const edge of outdoor.edges) {
    const from = outdoor.nodes.find((node) => node.id === edge.fromId);
    const to = outdoor.nodes.find((node) => node.id === edge.toId);
    assert.deepEqual(edge.points[0], [from.x, from.y], `${edge.fromId} track starts at its node`);
    assert.deepEqual(edge.points.at(-1), [to.x, to.y], `${edge.toId} track ends at its node`);
    assert.ok(edge.points.every(([x, y]) => x >= 0 && x <= outdoor.width && y >= 0 && y <= outdoor.height),
      `${edge.fromId} to ${edge.toId} stays inside the map bounds`);
  }
});

test("search finds Canteen, Admin Block, Seminar Hall and classrooms", async () => {
  for (const [query, nodeId] of [
    ["Canteen", "O_CANTEEN"],
    ["Admin Block", "O_ADMIN"],
    ["Seminar Hall", "G_SEM"],
    ["A203", "F2_A203"],
  ]) {
    assert.ok((await demo.search(query)).some((hit) => hit.nodeId === nodeId), query);
  }
  const classrooms = await demo.search("Mechanical classrooms");
  assert.ok(classrooms.length > 0);
  assert.ok(classrooms.every((hit) => hit.buildingId === "MECH" && /^[A-Z]\d{3}$/.test(hit.title)));
  assert.ok((await demo.search("Staff Room ECE First floor")).some((hit) => hit.nodeId === "EC1_EC1STF2"));
});

test("Dijkstra routes cover outdoor, cross-building and multi-floor destinations", async () => {
  for (const endNodeId of ["O_CANTEEN", "O_ADMIN", "G_SEM", "ECG_EMBLAB", "EC1_EC1STF2", "MCG_MECHHOD", "F2_A203"]) {
    const route = await demo.getRoute({ startNodeId: "O_GATE1", endNodeId });
    assert.equal(route.found, true, endNodeId);
    assert.ok(route.distance > 0);
    assert.ok(route.steps.length > 1);
  }

  const stepFree = await demo.getRoute({ startNodeId: "G_ENT", endNodeId: "F2_A203", accessible: true });
  assert.ok(stepFree.steps.some((step) => step.type === "lift"));
});

test("cross-building routes expose a continuous campus segment between floor maps", async () => {
  const route = await demo.getRoute({ startNodeId: "G_ENT", endNodeId: "ECG_EMBLAB" });
  assert.equal(route.found, true);
  assert.deepEqual(route.segments.map((segment) => segment.floorId), ["G", null, "ECG"]);
  assert.ok(route.segments[1].nodeIds.includes("O_ECE"));
});

test("QR start resolves while GPS remains unsnapped and Wi-Fi remains disabled", async () => {
  const located = await demo.locate({ qr: "https://campus.example/?start=O_GATE1" });
  assert.equal(located.resolved, true);
  assert.equal(located.nodeId, "O_GATE1");
  assert.equal(located.source, "qr");

  const gps = await demo.updateGpsPosition({ lat: 13.2, lng: 74.8, accuracy: 9, timestamp: 123 });
  assert.equal(gps.status, "alignment-pending");
  assert.equal(gps.rawPosition.lat, 13.2);
  assert.equal(gps.snappedPosition, null);
  await assert.rejects(demo.wifiUnavailable(), /requires a connected backend and physical campus calibration/);
});
