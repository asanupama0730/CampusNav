/**
 * Builds the navigation graph from the digitised floor files.
 * Distance of every walkable edge = drawing length x floor.mpu (metres per drawing unit).
 * mpu values are ESTIMATES: replace with surveyed values from Member 1.
 */
import B from "./floors/basement.js";
import G from "./floors/ground.js";
import F1 from "./floors/first.js";
import F2 from "./floors/second.js";
import F3 from "./floors/third.js";

const ORDER = [B, G, F1, F2, F3];
export const ROOMS = [], NODES = [], EDGES = [];

const inPoly = (x, y, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const poly = (s) => s.pts ?? (s.w != null ? [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]] : null);

function parse([type, label, a, b, c, d, e]) {
  if (Array.isArray(a)) return { type, label, pts: a, lx: b, ly: c, door: d };
  if (typeof a === "string") return { type, label, d: a, lx: b, ly: c, door: d };
  return { type, label, x: a, y: b, w: c, h: d, door: e, lx: a + c / 2, ly: b + d / 2 };
}

export const FLOORS = ORDER.map((f) => {
  const shapes = f.shapes.map(parse);
  const nodes = Object.entries(f.nodes).map(([k, [x, y, name]]) => ({ id: `${f.id}_${k}`, key: k, floorId: f.id, x, y, name }));
  const byKey = Object.fromEntries(nodes.map((n) => [n.key, n]));

  shapes.forEach((s) => {
    if (!s.door) return;
    const n = byKey[s.door];
    if (!n) throw new Error(`${f.id}: missing node ${s.door}`);
    s.roomId = `ADMIN_${f.id}_${s.door}`;
    n.name = s.label; n.kind = s.type;
    const cls = /^A-?B?\d{2,3}$/.test(s.label);
    ROOMS.push({ id: s.roomId, name: cls ? `Classroom ${s.label}` : s.label, number: cls ? s.label : "",
      floorId: f.id, nodeId: n.id, kind: cls ? "classroom" : s.type, dept: f.dept });
  });

  nodes.forEach((n) => {
    if (n.name) return;
    const hit = shapes.find((s) => s.type === "corridor" && inPoly(n.x, n.y, poly(s))) ||
                shapes.find((s) => s.type === "hall" && inPoly(n.x, n.y, poly(s)));
    if (hit?.label) { n.via = hit.label; n.viaType = hit.type; }
  });

  f.paths.forEach((p) => {
    const ks = p.split("-");
    for (let i = 0; i < ks.length - 1; i++) {
      const a = byKey[ks[i]], b = byKey[ks[i + 1]];
      if (!a || !b) throw new Error(`${f.id}: bad path ${p}`);
      EDGES.push({ from: a.id, to: b.id, type: "walk", accessible: true,
        distance: Math.round(Math.hypot(a.x - b.x, a.y - b.y) * f.mpu * 10) / 10 });
    }
  });

  NODES.push(...nodes);
  return { id: f.id, name: f.name, short: f.short, w: f.w, h: f.h, fs: f.fs, dept: f.dept, shapes };
});

// Vertical links between consecutive floors (cost in metres-equivalent)
[["S1", "stairs", 14], ["S2", "stairs", 14], ["LIFT", "lift", 8]].forEach(([k, type, cost]) => {
  for (let i = 0; i < ORDER.length - 1; i++) {
    EDGES.push({ from: `${ORDER[i].id}_${k}`, to: `${ORDER[i + 1].id}_${k}`, distance: cost, type, accessible: type === "lift" });
  }
});
