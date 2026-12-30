import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";
import { pool } from "../src/config/db.js";
import { loadGraph } from "../src/services/graph.js";

// Needs MySQL with data loaded (npm run db:init followed by npm run db:migrate).
let server, base;
test.before(async () => { await loadGraph(); server = app.listen(0); base = `http://localhost:${server.address().port}`; });
test.after(async () => { server.close(); await pool.end(); });
const get = (p) => fetch(base + p).then((r) => r.json());
const post = (p, body) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
const kinds = (r) => new Set(r.steps.map((s) => s.type));

test("health check talks to MySQL", async () => assert.deepEqual(await get("/api/health"), { ok: true, database: "connected" }));

test("floors: 11 floors with drawn shapes and nodes", async () => {
  const f = await get("/api/floors");
  assert.equal(f.length, 11);
  assert.deepEqual(f.slice(0, 5).map((x) => x.short), ["B", "G", "1", "2", "3"]);
  assert.ok(f.some((x) => x.buildingId === "ECE"));
  assert.ok(f.some((x) => x.buildingId === "MECH"));
  assert.ok(f.every((x) => x.shapes.length >= 5 && x.nodes.length >= 5));
  for (const id of ["ECG", "EC1", "EC2", "MC1", "MC2"]) {
    assert.ok(f.find((floor) => floor.id === id)?.mapImage?.startsWith("/maps/"), `${id} supplied map image`);
  }
  assert.ok(f.flatMap((x) => x.shapes).some((s) => Array.isArray(s.pts)), "polygons come back as arrays");
});

test("same-floor route: entrance to principal room", async () => {
  const r = await post("/api/route", { startNodeId: "G_ENT", endNodeId: "G_PRIN", accessible: false });
  assert.equal(r.found, true); assert.equal(r.segments.length, 1); assert.ok(r.distance > 10 && r.distance < 80);
});

test("normal route uses stairs only; step-free route uses lift only", async () => {
  for (const to of ["F1_A103", "F2_A203", "F3_HOD", "B_GCC"]) {
    const n = await post("/api/route", { startNodeId: "G_ENT", endNodeId: to, accessible: false });
    const s = await post("/api/route", { startNodeId: "G_ENT", endNodeId: to, accessible: true });
    assert.ok(kinds(n).has("stairs") && !kinds(n).has("lift"), `${to}: normal route`);
    assert.ok(kinds(s).has("lift") && !kinds(s).has("stairs"), `${to}: step-free route`);
  }
});

test("every place is reachable from the entrance, both ways", async () => {
  for (const g of await get("/api/places")) for (const p of g.items)
    for (const accessible of [false, true]) {
      if (accessible && g.buildingId !== "ADMIN") continue;
      assert.equal((await post("/api/route", { startNodeId: "G_ENT", endNodeId: p.nodeId, accessible })).found, true, p.title);
    }
});

test("bad ids are rejected", async () => {
  assert.equal((await post("/api/route", { startNodeId: "NOPE", endNodeId: "G_PRIN" })).found, false);
  const res = await fetch(base + "/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ startNodeId: "x'; DROP TABLE rooms;--", endNodeId: "G_PRIN" }) });
  assert.equal(res.status, 400);
});

test("SQL search finds rooms, washrooms and people; wildcards are escaped", async () => {
  assert.equal((await get("/api/search?q=A203"))[0].nodeId, "F2_A203");
  assert.ok((await get("/api/search?q=hod%20cse")).some((h) => h.roomId === "ADMIN_F2_HOD"));
  assert.ok((await get("/api/search?q=Canteen")).some((h) => h.nodeId === "O_CANTEEN"));
  assert.ok((await get("/api/search?q=Admin%20Block")).some((h) => h.nodeId === "O_ADMIN"));
  assert.ok((await get("/api/search?q=Seminar%20Hall")).some((h) => h.nodeId === "G_SEM"));
  assert.ok((await get("/api/search?q=ECE%20laboratories")).some((h) => h.buildingId === "ECE"));
  const mechanicalClassrooms = await get("/api/search?q=Mechanical%20classrooms");
  assert.ok(mechanicalClassrooms.some((h) => h.buildingId === "MECH"));
  assert.ok(mechanicalClassrooms.every((h) => /^[A-Z]\d{3}$/.test(h.title)));
  assert.ok((await get("/api/search?q=toilet")).length > 0);
  assert.ok((await get("/api/search?q=principal")).length > 0);
  assert.deepEqual(await get("/api/search?q=%25"), []);
});

test("places and faculty lists", async () => {
  const p = await get("/api/places");
  assert.equal(p.find((g) => g.floorId === "F3").floorName, "Third floor");
  assert.ok(p.find((g) => g.floorId === "G").items.some((i) => i.type === "entrance"));
  const f = await get("/api/faculty");
  assert.ok(f.some((x) => x.kind === "person" && /Principal/.test(x.role)) && f.some((x) => x.kind === "staffroom"));
});

test("ECE and Mechanical cross-building routing and outdoor map", async () => {
  const buildings = await get("/api/buildings");
  assert.ok(buildings.some((b) => b.id === "ECE"));
  assert.ok(buildings.some((b) => b.id === "MECH"));
  const outdoor = await get("/api/outdoor");
  assert.equal(outdoor.mode, "SCHEMATIC");
  assert.equal(outdoor.geographicAlignment, "pending-survey");
  assert.equal(outdoor.mapImage, "/maps/campus-overview.jpeg");
  assert.deepEqual([outdoor.width, outdoor.height], [1020, 768]);
  assert.ok(!outdoor.shapes, "campus map uses the original image, not footprint boxes");
  assert.ok(outdoor.nodes.some((node) => node.id === "O_ADMIN" && node.y === 430));
  assert.ok(outdoor.nodes.some((n) => n.id === "O_GATE1"));
  assert.ok(outdoor.entrances.length >= 3);
  const routes = [
    ["G_ENT", "ECG_EMBLAB"],
    ["G_ENT", "MCG_MECHHOD"],
    ["ECG_ENT", "MCG_MECHHOD"],
    ["O_GATE1", "O_CANTEEN"],
    ["O_GATE1", "G_SEM"],
    ["O_GATE1", "ECG_EMBLAB"],
    ["O_GATE2", "MC2_C204"],
  ];
  for (const [startNodeId, endNodeId] of routes) {
    const r = await post("/api/route", { startNodeId, endNodeId, accessible: false });
    assert.equal(r.found, true, `${startNodeId} -> ${endNodeId}`);
  }
});

test("GPS update reports unaligned live fixes without inventing a campus node", async () => {
  const now = Date.now();
  const valid = await fetch(base + "/api/gps/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: "test-browser-session-0001", lat: 13.3, lng: 74.7, accuracy: 10, timestamp: now }),
  });
  assert.equal(valid.status, 200);
  const result = await valid.json();
  assert.equal(result.mode, "OUTDOOR_GPS");
  assert.equal(result.status, "alignment-pending");
  assert.equal(result.snappedPosition, null);
  const stale = await fetch(base + "/api/gps/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: "test-browser-session-0001", lat: 13.3, lng: 74.7, accuracy: 10, timestamp: now - 120000 }),
  });
  assert.equal(stale.status, 400);
});

test("Wi-Fi positioning requires an unexpired paired session", async () => {
  const missing = await fetch(base + "/api/wifi/position", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ measurements: [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -60 }] }),
  });
  assert.equal(missing.status, 401);
  const invalid = await fetch(base + "/api/wifi/position", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pairingToken: "x".repeat(32), measurements: [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -60 }] }),
  });
  assert.equal(invalid.status, 401);

  const original = process.env.ADMIN_API_TOKEN;
  process.env.ADMIN_API_TOKEN = "test-admin-token";
  let sessionId;
  try {
    const paired = await fetch(base + "/api/positioning/pair", {
      method: "POST", headers: { Authorization: "Bearer test-admin-token", "Content-Type": "application/json" }, body: "{}",
    });
    assert.equal(paired.status, 201);
    const session = await paired.json();
    sessionId = session.sessionId;
    const missingTimestamp = await fetch(base + "/api/wifi/position", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairingToken: session.pairingToken, measurements: [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -60 }] }),
    });
    assert.equal(missingTimestamp.status, 400);
    const staleTimestamp = await fetch(base + "/api/wifi/position", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairingToken: session.pairingToken, measurements: [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -60, timestamp: Date.now() - 60000 }] }),
    });
    assert.equal(staleTimestamp.status, 400);
    const response = await fetch(base + "/api/wifi/position", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairingToken: session.pairingToken, measurements: [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -60, timestamp: Date.now() }] }),
    });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.mode, "INDOOR_WIFI");
    assert.equal(result.status, "uncalibrated");
    assert.equal(result.confidence, 0);
    const polled = await fetch(`${base}/api/positioning/sessions/${sessionId}/position`, {
      headers: { Authorization: `Bearer ${session.pairingToken}` },
    });
    assert.equal(polled.status, 200);
    assert.equal((await polled.json()).mode, "UNKNOWN");
  } finally {
    if (sessionId) await pool.query("DELETE FROM positioning_sessions WHERE id=?", [sessionId]);
    if (original === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = original;
  }
});

test("admin endpoints reject missing and invalid credentials", async () => {
  const original = process.env.ADMIN_API_TOKEN;
  delete process.env.ADMIN_API_TOKEN;
  try {
    const missing = await fetch(base + "/api/positioning/pair", { method: "POST" });
    assert.equal(missing.status, 503);
    for (const path of ["/api/gps/control-points", "/api/gps/coverage", "/api/wifi/reference-points", "/api/wifi/export", "/api/wifi/export.csv"]) {
      const protectedRead = await fetch(base + path);
      assert.equal(protectedRead.status, 503, `${path} requires an admin token`);
    }
    process.env.ADMIN_API_TOKEN = "configured-test-token";
    const invalid = await fetch(base + "/api/positioning/pair", {
      method: "POST", headers: { Authorization: "Bearer different-token" },
    });
    assert.equal(invalid.status, 401);
    const invalidBoundary = await fetch(base + "/api/buildings/ADMIN/boundary", {
      method: "PUT",
      headers: { Authorization: "Bearer configured-test-token", "Content-Type": "application/json" },
      body: JSON.stringify({ boundary: [[13, 74], [13, 74.1], [13, 74.1]] }),
    });
    assert.equal(invalidBoundary.status, 400);
    const invalidQr = await fetch(base + "/api/qr/generate", {
      method: "POST",
      headers: { Authorization: "Bearer configured-test-token", "Content-Type": "application/json" },
      body: JSON.stringify({ value: "NOT_A_NODE", format: "png" }),
    });
    assert.equal(invalidQr.status, 404);
  } finally {
    if (original === undefined) delete process.env.ADMIN_API_TOKEN;
    else process.env.ADMIN_API_TOKEN = original;
  }
});

test("locate: QR url, beacon, GPS not configured", async () => {
  const qr = await post("/api/locate", { qr: "https://campus.example/?start=F2_A203" });
  assert.equal(qr.nodeId, "F2_A203"); assert.equal(qr.source, "qr");
  assert.equal((await post("/api/locate", { beacons: [{ id: "BLE-F2-CSE", rssi: -60 }] })).floorId, "F2");
  assert.equal((await post("/api/locate", { gps: { lat: 1, lng: 1, accuracy: 10 } })).resolved, false);
  assert.equal((await post("/api/locate", { qr: "nonsense" })).resolved, false);
});

test("cross-building routes preserve one continuous estimated campus segment", async () => {
  for (const [startNodeId, endNodeId] of [
    ["MC2_C204", "F2_A204"],
    ["F2_A204", "MC2_C204"],
  ]) {
    const route = await post("/api/route", { startNodeId, endNodeId, accessible: false });
    assert.equal(route.found, true, `${startNodeId} -> ${endNodeId}`);
    const campus = route.segments.find((segment) => segment.floorId === null);
    assert.ok(campus, "the route includes an outdoor campus segment");
    const expectedOutdoorOrder = startNodeId === "MC2_C204"
      ? ["O_MECH", "O_J2", "O_ADMIN"]
      : ["O_ADMIN", "O_J2", "O_MECH"];
    assert.deepEqual(campus.nodeIds, expectedOutdoorOrder);
    assert.equal(campus.buildingId, "CAMPUS");
    assert.equal(campus.distanceEstimated, true);
    assert.equal(route.distanceEstimated, true);
    if (startNodeId === "F2_A204") {
      assert.equal(route.segments.find((segment) => segment.floorId === "G").distanceEstimated, true);
    }
    assert.ok(route.steps.some((step) => step.type === "building_exit" && step.text.startsWith("Exit ")));
    assert.ok(route.steps.some((step) => step.type === "walk" && /Walk towards (Admin Block|Civil and Mechanical Block)/.test(step.text)));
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
    assert.equal((await post("/api/route", { startNodeId, endNodeId })).found, true, `${startNodeId} -> ${endNodeId}`);
  }
});
