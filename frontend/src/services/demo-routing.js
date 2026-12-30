import {routingNode} from "../utils/vectorPlans.js";
// This static-site copy mirrors the pure backend routing helpers because Vercel builds frontend/ alone.
export function dijkstra(nodes, edges, start, end, { accessible = false } = {}) {
  const adjacency = Object.fromEntries(nodes.map((node) => [node.id, []]));
  edges.forEach((edge) => {
    if (accessible && !edge.accessible) return;
    adjacency[edge.from].push([edge.to, edge]);
    adjacency[edge.to].push([edge.from, edge]);
  });
  const distances = Object.fromEntries(nodes.map((node) => [node.id, Infinity]));
  const previous = {};
  const done = new Set();
  distances[start] = 0;

  while (true) {
    let current = null;
    for (const id in distances) {
      if (!done.has(id) && (current === null || distances[id] < distances[current])) current = id;
    }
    if (current === null || distances[current] === Infinity || current === end) break;
    done.add(current);
    for (const [next, edge] of adjacency[current]) {
      const distance = distances[current] + edge.distance;
      if (distance < distances[next]) {
        distances[next] = distance;
        previous[next] = { id: current, edge };
      }
    }
  }
  if (distances[end] === Infinity) return null;

  const nodeIds = [end], usedEdges = [];
  for (let current = end; previous[current]; current = previous[current].id) {
    nodeIds.unshift(previous[current].id);
    usedEdges.unshift(previous[current].edge);
  }
  return { distance: distances[end], nodeIds, edges: usedEdges };
}

const turnAngle = (a, b) => Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * (180 / Math.PI);
const BUILDING_NAMES = { ADMIN: "Admin Block", ECE: "ECE Block", MECH: "Civil and Mechanical Block" };
const buildingName = (id) => BUILDING_NAMES[id] || id || "the building";
const edgeEstimated = (edge) => !!edge.distanceEstimated || ["building_exit", "pedestrian"].includes(edge.type);

function buildRoute(route, nodeMap, floors) {
  const floorOrder = Object.fromEntries(floors.map((floor, index) => [floor.id, index]));
  const floorNames = Object.fromEntries(floors.map((floor) => [floor.id, floor.name]));
  const floorStatus = Object.fromEntries(floors.map((floor) => [floor.id, floor.verificationStatus]));
  const path = route.nodeIds.map((id) => nodeMap[id]);
  const edges = route.edges;
  const segments = [];

  path.forEach((node, index) => {
    const last = segments[segments.length - 1];
    const segmentBuildingId = node.floorId == null ? "CAMPUS" : node.buildingId ?? null;
    if (last && last.floorId === (node.floorId ?? null) && last.buildingId === segmentBuildingId) {
      last.nodeIds.push(node.id);
      if (edges[index]) {
        last.distance += edges[index].distance;
        last.distanceEstimated ||= edgeEstimated(edges[index]);
      }
      return;
    }
    if (last) {
      last.exit = {
        type: edges[index - 1].type,
        name: path[index - 1].name,
        dir: floorOrder[node.floorId] > floorOrder[last.floorId] ? "up" : "down",
        toFloorId: node.floorId,
      };
    }
    const segment = {
      floorId: node.floorId ?? null,
      buildingId: segmentBuildingId,
      nodeIds: [node.id],
      entry: last ? last.exit : null,
      distance: 0,
      distanceEstimated: node.floorId == null || floorStatus[node.floorId] !== "verified",
    };
    if (edges[index]) {
      segment.distance += edges[index].distance;
      segment.distanceEstimated ||= edgeEstimated(edges[index]);
    }
    segments.push(segment);
  });
  segments.forEach((segment) => { segment.distance = Math.round(segment.distance * 10) / 10; });

  const steps = [{ text: `Start at ${path[0].name || "your position"}`, type: "start", floorId: path[0].floorId, nodeId: path[0].id }];
  let run = null, previousVector = null;
  const flush = () => {
    if (!run) return;
    const distance = Math.max(1, Math.round(run.distance)), endNode = run.end;
    const top = Object.values(run.vias).sort((a, b) => b.distance - a.distance)[0];
    if (top) { run.via = top.via; run.viaType = top.viaType; }
    const tail = endNode.name ? ` to ${endNode.name}` : run.via ? ` ${run.viaType === "hall" ? "through" : "along"} ${run.via}` : "";
    const text = endNode.name && distance < 4
      ? (run.turn ? `Turn ${run.turn} into ${endNode.name}` : `Continue into ${endNode.name}`)
      : `${run.turn ? `Turn ${run.turn}, walk` : "Walk"} ${distance} m${tail}`;
    steps.push({ text, type: run.turn || "walk", floorId: endNode.floorId, nodeId: endNode.id });
    run = null;
  };

  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index], from = path[index], to = path[index + 1];
    if (edge.type === "building_exit") {
      flush();
      steps.push({
        text: from.floorId
          ? `Exit ${buildingName(from.buildingId)} at ${from.name || "the entrance"}`
          : `Enter ${buildingName(to.buildingId)} at ${to.name || "the entrance"}`,
        type: "building_exit",
        floorId: to.floorId ?? null,
        nodeId: to.id,
      });
      previousVector = null;
      continue;
    }
    if (edge.type === "stairs" || edge.type === "lift") {
      flush();
      let endIndex = index;
      while (edges[endIndex + 1] && edges[endIndex + 1].type === edge.type) endIndex++;
      const destination = path[endIndex + 1], count = endIndex - index + 1;
      const direction = floorOrder[destination.floorId] > floorOrder[from.floorId] ? "up" : "down";
      const connector = edge.type === "lift" ? "the lift" : from.name || "the staircase";
      steps.push({
        text: `Take ${connector} ${direction}${count > 1 ? ` ${count} floors` : ""} to the ${floorNames[destination.floorId]}`,
        type: edge.type,
        dir: direction,
        floorId: destination.floorId,
        nodeId: destination.id,
      });
      index = endIndex;
      previousVector = null;
      continue;
    }
    if (edge.type === "pedestrian" && from.floorId == null && to.floorId == null) {
      flush();
      let endIndex = index, distance = edge.distance;
      while (edges[endIndex + 1]?.type === "pedestrian" && path[endIndex + 1].floorId == null && path[endIndex + 2].floorId == null) {
        endIndex++;
        distance += edges[endIndex].distance;
      }
      const destination = path[path.length - 1];
      const target = destination.buildingId && destination.buildingId !== "CAMPUS"
        ? buildingName(destination.buildingId)
        : destination.name || "your destination";
      const metres = Math.max(1, Math.round(distance));
      steps.push({
        text: `Walk towards ${target} (estimated ${metres} m)`,
        type: "walk",
        floorId: null,
        nodeId: path[endIndex + 1].id,
        distance,
        estimated: true,
      });
      index = endIndex;
      previousVector = null;
      continue;
    }

    const vector = { x: to.x - from.x, y: to.y - from.y };
    let turn = null;
    if (previousVector) {
      const degrees = turnAngle(previousVector, vector);
      if (Math.abs(degrees) >= 50) turn = degrees > 0 ? "right" : "left";
    }
    if (run && turn) {
      if (run.distance < 6 && !run.end.name) turn = null;
      else flush();
    }
    if (!run) run = { distance: 0, turn, vias: {}, end: to };
    if (to.via) {
      const via = run.vias[to.via] || (run.vias[to.via] = { via: to.via, viaType: to.viaType, distance: 0 });
      via.distance += edge.distance;
    }
    run.distance += edge.distance;
    run.end = to;
    previousVector = vector;
    if (to.name) flush();
  }
  flush();

  const destination = path[path.length - 1];
  steps.push({ text: `You have arrived at ${destination.name || "your destination"}`, type: "end", floorId: destination.floorId, nodeId: destination.id });
  return {
    found: true,
    distance: Math.round(route.distance),
    distanceEstimated: segments.some((segment) => segment.distanceEstimated),
    nodeIds: route.nodeIds,
    segments,
    steps,
  };
}

export function findDemoRoute({ nodes, edges, floors, startNodeId, endNodeId, accessible = false }) {
  const nodeMap = Object.fromEntries(nodes.map((node) => [node.id, routingNode(node)]));
  if (!nodeMap[startNodeId] || !nodeMap[endNodeId]) return { found: false, reason: "unknown-node" };
  const route = accessible
    ? dijkstra(nodes, edges, startNodeId, endNodeId, { accessible: true })
    : dijkstra(nodes, edges.filter((edge) => edge.type !== "lift"), startNodeId, endNodeId) ||
      dijkstra(nodes, edges, startNodeId, endNodeId);
  return route ? buildRoute(route, nodeMap, floors) : { found: false, reason: "unreachable" };
}
