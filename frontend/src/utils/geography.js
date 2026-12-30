import footprints from "../data/footprints.json" with { type: "json" };
const { other, ...named } = footprints;
export const obstacles = [...Object.values(named), ...other];
import approachRoad from "../data/approach-road.json" with {type:"json"};
import osm from "../data/osm.json" with { type: "json" };
import survey from "../data/survey.json" with { type: "json" };
import { CAMPUS_ANCHORS } from "./gpsMapProjection.js";
import { isInsideBuildingBoundary as inside } from "./buildingGeofence.js";
import { dijkstra } from "../services/demo-routing.js";

export const campus = osm.find((w) => w.id === 225005870).points;
export const roads = [...osm.filter((w) => !w.name).map((w) => w.points), approachRoad,...survey.paths];
export const doors = { ADMIN: ["O_ADMIN", "G_ENT"], MECH: ["O_MECH", "MCG_ENT"], ECE: ["O_ECE", "ECG_ENT"] };
export const landmarks = Object.fromEntries(
  CAMPUS_ANCHORS.map(({ lat, lng }, i) => [["O_LIBRARY", "O_ADMIN", "O_HOSTEL"][i], [lat, lng]]),
);
export const coordinate = ([lat, lng]) => ({ lat, lng });
export const valid = (p) =>
  Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
export const fresh = (p, now = Date.now()) =>
  valid(p) &&
  Number.isFinite(p.accuracy) &&
  p.accuracy > 0 &&
  Number.isFinite(p.timestamp) &&
  now - p.timestamp <= 15000 &&
  now - p.timestamp >= -2000;
export const gpsError = (code) =>
  ({ 1: "Location permission denied. Enable it in site settings.", 3: "Location timed out. Retrying…" })[code] ||
  "Location unavailable. Check device location services.";
const xy = (a, b) => [(b.lng - a.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180), (b.lat - a.lat) * 111320];
export const metres = (a, b) => Math.hypot(...xy(a, b));
function project(p, a, b) {
  const [x, y] = xy(a, b),
    [u, v] = xy(a, p);
  const t = Math.max(0, Math.min(1, (x * u + y * v) / (x * x + y * y || 1)));
  const point = { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) };
  return { point, distance: metres(p, point), bearing: Math.atan2(x, y) };
}
export function clearance(p, polygon) {
  return Math.min(
    ...polygon.map((v, i) => project(p, coordinate(v), coordinate(polygon[(i + 1) % polygon.length])).distance),
  );
}
export const coverageBuffer=180;
export function covered(p,buffer=coverageBuffer){
  return valid(p) && (inside(p,campus)||clearance(p,campus)<=buffer);
}
export function outsideCount(count,p){
  if(!fresh(p)||p.accuracy>60||covered(p,coverageBuffer+p.accuracy)) return 0;
  return Math.min(2,count+1);
}
export function describe(p) {
  if (!fresh(p)) return "Waiting for a fresh location";
  if (!inside(p, campus) && covered(p)) return "Near campus";
  if (!inside(p, campus))
    return clearance(p, campus) > p.accuracy ? "Outside campus" : "Campus boundary uncertain";
  if (p.accuracy > 20) return "Low accuracy · location uncertain";
  const near = Object.entries(landmarks).find(([, v]) => metres(p, coordinate(v)) + p.accuracy < 30);
  return near
    ? "Near " + { O_ADMIN: "Admin Block", O_LIBRARY: "Library / MDAA", O_HOSTEL: "Hostel" }[near[0]]
    : "Within mapped campus";
}
export function match(p, paths = roads, polygons = []) {
  let best;
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        hit = project(p, coordinate(a), coordinate(b));
      const penalty =
        p.speed > 0.8 && Number.isFinite(p.heading)
          ? 3 * Math.abs(Math.sin((p.heading * Math.PI) / 180 - hit.bearing))
          : 0;
      const score = hit.distance + penalty;
      if (best && score >= best.score) continue;
      if (
        polygons.some((poly) => inside(p, poly) || inside(hit.point, poly) || clearance(p, poly) <= hit.distance)
      )
        continue;
      best = { ...hit, a, b, score };
    }
  return best;
}
function clearSegments(paths) {
  return paths.flatMap(path => path.slice(1).flatMap((b, i) =>
    obstacles.some(poly => crosses(path[i], b, poly)) ? [] : [[path[i], b]]
  ));
}
export const mappedSegments = clearSegments(roads);
const serviceSegments = clearSegments(roads.slice(0, 3));

// A provisional stop is a point ON a service road. The gap to the
// machine-detected outline is never drawn or used as a walking connection.
export const gateJunctions = { O_GATE1: roads[2][0], O_GATE2: roads[1][0] };
function roadStop(id) {
  if (gateJunctions[id]) return coordinate(gateJunctions[id]);
  const shape = named[id];
  if (!shape) return;
  let best;
  for (const corner of shape) {
    const hit = match(coordinate(corner), serviceSegments);
    if (!hit || hit.distance > 25 || hit.distance >= (best?.distance ?? Infinity)) continue;
    const stop = [hit.point.lat, hit.point.lng];
    if (obstacles.some(poly => poly !== shape && crosses(corner, stop, poly))) continue;
    best = hit;
  }
  return best?.point;
}
export function targetFor(to, floors) {
  const building = floors.find((f) => f.id === to.floorId)?.buildingId;
  const id = doors[building]?.[0] || to.nodeId;
  const coords = survey.entrances[building] || survey.nodes[id];
  if (coords) return { id, point: coordinate(coords), building };
  const point = id === "O_ADMIN" ? coordinate(landmarks[id]) : roadStop(id);
  return point && { id, point, building, estimated: true };
}
// Split the two matched edges at their projected points. Never draw a shortcut to a building centroid.
export function approach(p, target, polygons = [], paths = roads) {
  if (!target || !valid(target.point) || !fresh(p) || p.accuracy > 12 || !covered(p)) return null;
  if (paths === roads) {
    paths = mappedSegments;
    polygons = [...polygons, ...obstacles];
  }
  const start = match(p, paths, polygons),
    end = match(target.point, paths);
  if (!start || !end || start.distance > Math.min(10, p.accuracy + 3) || end.distance > 25) return null;
  const points = new Map(),
    edges = [];
  function link(a, b) {
    const from = a.join(","),
      to = b.join(",");
    points.set(from, a);
    points.set(to, b);
    edges.push({ from, to, distance: metres(coordinate(a), coordinate(b)) });
  }
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      if (polygons.some((poly) => crosses(a, b, poly))) continue;
      link(a, b);
      for (const hit of [start, end])
        if (hit.a === a && hit.b === b) {
          const v = [hit.point.lat, hit.point.lng];
          link(a, v);
          link(v, b);
        }
    }
  const key = (h) => [h.point.lat, h.point.lng].join(",");
  if (!points.has(key(start)) || !points.has(key(end))) return null;
  if (start.a === end.a && start.b === end.b) link(points.get(key(start)), points.get(key(end)));
  const r = dijkstra(
    [...points.keys()].map((id) => ({ id })),
    edges,
    key(start),
    key(end),
  );
  return (
    r && {
      line: r.nodeIds.map((id) => points.get(id)),
      distance: r.distance,
      gap: end.distance,
      origin: p,
      target: target.id,
    }
  );
}
function crosses(a, b, poly) {
  if (inside(coordinate(a), poly) || inside(coordinate(b), poly)) return true;
  const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  return poly.some((c, i) => {
    const d = poly[(i + 1) % poly.length];
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  });
}
export function progress(old,p,target,polygons){
  const next=advance(old,p,target,polygons);
  if(!next) return null;
  const same=old?.target===target.id;
  const close=next.distance<=7 && p.accuracy<=8 && metres(p,coordinate(next.line.at(-1)))<=10;
  const since=close?(same && old.closeSince || p.timestamp):null;
  const total=same && !next.rerouted?old.total:next.distance;
  const arrived=close && p.timestamp-since>=3500;
  if(next===old && old.arrived===arrived && old.closeSince===since)return old;
  return {...next,total,closeSince:since,arrived};
}
function advance(old, p, target, polygons) {
  if (!fresh(p) || p.accuracy > 12 || !covered(p)) return null;
  if (old && !old.pending && old.target === target?.id && metres(old.origin, p) < Math.max(3, p.accuracy / 2)) {
    const hit = match(p, roads, polygons);
    if (hit && hit.distance <= Math.min(10, p.accuracy + 3)) return old;
  }
  const next = approach(p, target, polygons);
  if (!next) return null;
  const deviation = old?.line.length > 1 && match(p, [old.line])?.distance > Math.max(7, p.accuracy);
  if (deviation && !old.pending) return { ...old, pending: true };
  return { ...next, rerouted: !!deviation };
}
export function sitesFor(buildings) {
  return Object.keys(doors).map((id) => ({
    id,
    polygon: survey.boundaries[id] || buildings.find((b) => b.id === id)?.geographicBoundary,
    entrance: survey.entrances[id]
      ? coordinate(survey.entrances[id])
      : buildings.find((b) => b.id === id)?.geographicEntrance,
  }));
}
