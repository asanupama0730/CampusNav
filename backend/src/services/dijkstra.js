/**
 * Dijkstra shortest path over the walking graph (non-negative distances).
 * options.accessible = true ignores edges that are not step-free.
 * Returns { distance, nodeIds, edges } or null when unreachable.
 */
export function dijkstra(nodes, edges, start, end, { accessible = false } = {}) {
  const adj = Object.fromEntries(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => {
    if (accessible && !e.accessible) return;
    adj[e.from].push([e.to, e]);
    adj[e.to].push([e.from, e]);
  });
  const dist = Object.fromEntries(nodes.map((n) => [n.id, Infinity]));
  const prev = {};
  const done = new Set();
  dist[start] = 0;

  while (true) {
    let u = null;
    for (const id in dist) if (!done.has(id) && (u === null || dist[id] < dist[u])) u = id;
    if (u === null || dist[u] === Infinity || u === end) break;
    done.add(u);
    for (const [v, e] of adj[u]) {
      const d = dist[u] + e.distance;
      if (d < dist[v]) { dist[v] = d; prev[v] = { id: u, edge: e }; }
    }
  }
  if (dist[end] === Infinity) return null;

  const nodeIds = [end], used = [];
  for (let c = end; prev[c]; c = prev[c].id) { nodeIds.unshift(prev[c].id); used.unshift(prev[c].edge); }
  return { distance: dist[end], nodeIds, edges: used };
}
