/**
 * Turns a shortest-path result into floor segments and plain-language steps
 * ("Turn left, walk 12 m to A203", "Take Staircase 1 up to the Second floor").
 */
const cross = (a, b) => Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * (180 / Math.PI);

export function buildRoute(r, nodeMap, floors) {
  const idx = Object.fromEntries(floors.map((f, i) => [f.id, i]));
  const fname = Object.fromEntries(floors.map((f) => [f.id, f.name]));
  const path = r.nodeIds.map((id) => nodeMap[id]);
  const E = r.edges;

  const segments = [];
  path.forEach((n, i) => {
    const last = segments[segments.length - 1];
    if (last && last.floorId === n.floorId && last.buildingId === n.buildingId) { last.nodeIds.push(n.id); return; }
    if (last) {
      last.exit = { type: E[i - 1].type, name: path[i - 1].name, dir: idx[n.floorId] > idx[last.floorId] ? "up" : "down", toFloorId: n.floorId };
    }
    segments.push({ floorId: n.floorId ?? null, buildingId: n.buildingId ?? null, nodeIds: [n.id], entry: last ? last.exit : null });
  });

  const steps = [{ text: `Start at ${path[0].name || "your position"}`, type: "start", floorId: path[0].floorId, nodeId: path[0].id }];
  let run = null, prev = null;
  const flush = () => {
    if (!run) return;
    const d = Math.max(1, Math.round(run.dist)), e = run.end;
    const top = Object.values(run.vias).sort((a, b) => b.d - a.d)[0];
    if (top) { run.via = top.via; run.viaType = top.viaType; }
    const tail = e.name ? ` to ${e.name}` : run.via ? ` ${run.viaType === "hall" ? "through" : "along"} ${run.via}` : "";
    const text = e.name && d < 4
      ? (run.turn ? `Turn ${run.turn} into ${e.name}` : `Continue into ${e.name}`)
      : `${run.turn ? `Turn ${run.turn}, walk` : "Walk"} ${d} m${tail}`;
    steps.push({ text, type: run.turn || "walk", floorId: e.floorId, nodeId: e.id });
    run = null;
  };

  for (let k = 0; k < E.length; k++) {
    const e = E[k], a = path[k], b = path[k + 1];
    if (e.type === "building_exit") {
      flush();
      steps.push({
        text: a.floorId ? `Exit ${a.buildingId || "the building"} to the campus path` : `Enter ${b.buildingId || "the building"} at ${b.name || "the entrance"}`,
        type: "building_exit",
        floorId: b.floorId ?? null,
        nodeId: b.id,
      });
      prev = null;
      continue;
    }
    if (e.type === "stairs" || e.type === "lift") {
      flush();
      let j = k;
      while (E[j + 1] && E[j + 1].type === e.type) j++;
      const to = path[j + 1], n = j - k + 1;
      const dir = idx[to.floorId] > idx[a.floorId] ? "up" : "down";
      const what = e.type === "lift" ? "the lift" : a.name;
      steps.push({ text: `Take ${what} ${dir}${n > 1 ? ` ${n} floors` : ""} to the ${fname[to.floorId]}`, type: e.type, dir, floorId: to.floorId, nodeId: to.id });
      k = j; prev = null;
      continue;
    }
    const v = { x: b.x - a.x, y: b.y - a.y };
    let turn = null;
    if (prev) { const deg = cross(prev, v); if (Math.abs(deg) >= 50) turn = deg > 0 ? "right" : "left"; }
    if (run && turn) { if (run.dist < 6 && !run.end.name) turn = null; else flush(); }
    if (!run) run = { dist: 0, turn, vias: {}, end: b };
    if (b.via) { const v2 = (run.vias[b.via] ||= { via: b.via, viaType: b.viaType, d: 0 }); v2.d += e.distance; }
    run.dist += e.distance; run.end = b;
    prev = v;
    if (b.name) flush();
  }
  flush();
  const dest = path[path.length - 1];
  steps.push({ text: `You have arrived at ${dest.name || "your destination"}`, type: "end", floorId: dest.floorId, nodeId: dest.id });

  return { found: true, distance: Math.round(r.distance), nodeIds: r.nodeIds, segments, steps };
}
