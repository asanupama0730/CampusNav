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

test("cross-building route preview retains and estimates the entire outdoor segment", async () => {
  for (const [startNodeId, endNodeId, outdoorOrder] of [
    ["MC2_C204", "F2_A204", ["O_MECH", "O_J2", "O_ADMIN"]],
    ["F2_A204", "MC2_C204", ["O_ADMIN", "O_J2", "O_MECH"]],
  ]) {
    const route = await demo.getRoute({ startNodeId, endNodeId });
    assert.equal(route.found, true);
    assert.ok(route.nodeIds.includes("MC2_C204") && route.nodeIds.includes("F2_A204"));
    assert.deepEqual(route.nodeIds.filter((id) => outdoorOrder.includes(id)), outdoorOrder);
    const campus = route.segments.find((segment) => segment.floorId === null);
    assert.deepEqual(campus.nodeIds, outdoorOrder);
    assert.equal(campus.buildingId, "CAMPUS");
    assert.equal(campus.distanceEstimated, true);
    assert.equal(route.distanceEstimated, true);
    if (startNodeId === "F2_A204") {
      assert.equal(route.segments.find((segment) => segment.floorId === "G").distanceEstimated, true);
    }
    const outdoor = await demo.getOutdoorMap();
    for (const id of outdoorOrder) {
      const node = outdoor.nodes.find((candidate) => candidate.id === id);
      assert.ok(Number.isFinite(node?.x) && Number.isFinite(node?.y), `${id} has campus-map coordinates`);
    }
    for (let index = 0; index < outdoorOrder.length - 1; index++) {
      assert.ok(outdoor.edges.some((edge) =>
        (edge.fromId === outdoorOrder[index] && edge.toId === outdoorOrder[index + 1]) ||
        (edge.toId === outdoorOrder[index] && edge.fromId === outdoorOrder[index + 1])),
      `${outdoorOrder[index]} connects to ${outdoorOrder[index + 1]}`);
    }
    assert.ok(route.steps.some((step) => step.type === "building_exit" && step.text.startsWith("Exit ")));
    assert.ok(route.steps.some((step) => step.type === "walk" && step.text.includes("Walk towards ")));
    assert.ok(route.steps.some((step) => step.type === "building_exit" && step.text.startsWith("Enter ")));
    assert.ok(route.steps.some((step) => /Second floor/.test(step.text)));
  }

  for (const [startNodeId, endNodeId] of [
    ["ECG_ENT", "O_ADMIN"],
    ["ECG_ENT", "O_MECH"],
    ["MCG_ENT", "O_CANTEEN"],
    ["O_GATE1", "G_SEM"],
    ["G_ENT", "F2_A204"],
  ]) {
    assert.equal((await demo.getRoute({ startNodeId, endNodeId })).found, true, `${startNodeId} -> ${endNodeId}`);
  }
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
