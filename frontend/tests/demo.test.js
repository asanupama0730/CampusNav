import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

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

test("static snapshot includes all indoor floors and the unaligned outdoor map", async () => {
  const floors = await demo.getFloors();
  assert.equal(floors.length, 11);
  assert.ok(floors.every((floor) => floor.shapes.length > 0 && floor.nodes.length > 0));
  assert.ok(floors.some((floor) => floor.buildingId === "ECE"));
  assert.ok(floors.some((floor) => floor.buildingId === "MECH"));

  const outdoor = await demo.getOutdoorMap();
  assert.equal(outdoor.mode, "SCHEMATIC");
  assert.equal(outdoor.geographicAlignment, "pending-survey");
  assert.ok(outdoor.nodes.some((node) => node.id === "O_CANTEEN"));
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
});

test("Dijkstra routes cover outdoor, cross-building and multi-floor destinations", async () => {
  for (const endNodeId of ["O_CANTEEN", "O_ADMIN", "G_SEM", "ECG_EMBLAB", "MCG_MECHHOD", "F2_A203"]) {
    const route = await demo.getRoute({ startNodeId: "O_GATE1", endNodeId });
    assert.equal(route.found, true, endNodeId);
    assert.ok(route.distance > 0);
    assert.ok(route.steps.length > 1);
  }

  const stepFree = await demo.getRoute({ startNodeId: "G_ENT", endNodeId: "F2_A203", accessible: true });
  assert.ok(stepFree.steps.some((step) => step.type === "lift"));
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
  await assert.rejects(demo.wifiUnavailable(), /disabled in this read-only demo/);
});
