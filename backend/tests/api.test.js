import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";
import { pool } from "../src/config/db.js";
import { loadGraph } from "../src/services/graph.js";

// Needs MySQL with the data loaded (npm run db:init).
let server, base;
test.before(async () => { await loadGraph(); server = app.listen(0); base = `http://localhost:${server.address().port}`; });
test.after(async () => { server.close(); await pool.end(); });
const get = (p) => fetch(base + p).then((r) => r.json());
const post = (p, body) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
const kinds = (r) => new Set(r.steps.map((s) => s.type));

test("health check talks to MySQL", async () => assert.deepEqual(await get("/api/health"), { ok: true, database: "connected" }));

test("floors: 5 floors with drawn shapes and nodes", async () => {
  const f = await get("/api/floors");
  assert.equal(f.length, 5);
  assert.deepEqual(f.map((x) => x.short), ["B", "G", "1", "2", "3"]);
  assert.ok(f.every((x) => x.shapes.length > 10 && x.nodes.length > 10));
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
    for (const accessible of [false, true])
      assert.equal((await post("/api/route", { startNodeId: "G_ENT", endNodeId: p.nodeId, accessible })).found, true, p.title);
});

test("bad ids are rejected", async () => {
  assert.equal((await post("/api/route", { startNodeId: "NOPE", endNodeId: "G_PRIN" })).found, false);
  const res = await fetch(base + "/api/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ startNodeId: "x'; DROP TABLE rooms;--", endNodeId: "G_PRIN" }) });
  assert.equal(res.status, 400);
});

test("SQL search finds rooms, washrooms and people; wildcards are escaped", async () => {
  assert.equal((await get("/api/search?q=A203"))[0].nodeId, "F2_A203");
  assert.ok((await get("/api/search?q=hod%20cse")).some((h) => h.roomId === "ADMIN_F2_HOD"));
  assert.ok((await get("/api/search?q=toilet")).length > 0);
  assert.ok((await get("/api/search?q=principal")).length > 0);
  assert.deepEqual(await get("/api/search?q=%25"), []);
});

test("places and faculty lists", async () => {
  const p = await get("/api/places");
  assert.equal(p[0].floorName, "Third floor");
  assert.ok(p.find((g) => g.floorId === "G").items.some((i) => i.type === "entrance"));
  const f = await get("/api/faculty");
  assert.ok(f.some((x) => x.kind === "person" && /Principal/.test(x.role)) && f.some((x) => x.kind === "staffroom"));
});

test("locate: QR url, beacon, GPS not configured", async () => {
  const qr = await post("/api/locate", { qr: "https://campus.example/?start=F2_A203" });
  assert.equal(qr.nodeId, "F2_A203"); assert.equal(qr.source, "qr");
  assert.equal((await post("/api/locate", { beacons: [{ id: "BLE-F2-CSE", rssi: -60 }] })).floorId, "F2");
  assert.equal((await post("/api/locate", { gps: { lat: 1, lng: 1, accuracy: 10 } })).resolved, false);
  assert.equal((await post("/api/locate", { qr: "nonsense" })).resolved, false);
});
