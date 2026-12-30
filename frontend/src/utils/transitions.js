import { fresh, metres, clearance } from "./geography.js";
import { isInsideBuildingBoundary as inside } from "./buildingGeofence.js";

export const limits = { accuracy: 10, approach: 22, readings: 3, dwell: 4000, gap: 10000, hold: 10000 };
export function checkpoint(building, now = Date.now()) {
  return { mode: building ? "INDOOR" : "OUTDOOR", building, since: now, count: 0 };
}
export function transition(state, p, sites, next, now = Date.now(), rules = limits) {
  const building = state.building;
  const idle = { ...state, count: 0, near: null, mode: building ? "INDOOR" : "OUTDOOR" };
  if (!fresh(p, now) || p.accuracy > rules.accuracy)
    return { ...idle, mode: "LOCATION_UNCERTAIN", approached: null };
  if (state.last >= p.timestamp) return state;
  idle.last = p.timestamp;
  const nearby=sites.filter(s=>s.entrance && metres(p,s.entrance)<=rules.approach);
  const site = !building && nearby.length===1 ? nearby[0] : sites.find((s) => s.id === (building || next));
  if (idle.candidate !== site?.id) {
    idle.approached = null;
    idle.candidate = site?.id;
  }
  const near = site?.entrance && metres(p, site.entrance) <= rules.approach;
  const known = sites.filter((s) => s.polygon?.length >= 3);
  const hits = known.filter((s) => inside(p, s.polygon));
  const ambiguous = known.some((s) => s !== site && (hits.includes(s) || clearance(p, s.polygon) < p.accuracy));
  if (ambiguous) return { ...idle, mode: "LOCATION_UNCERTAIN", approached: null };
  if (!site || now - state.since < rules.hold) return idle;
  const within = hits.includes(site);
  if (!building && near) {
    idle.mode = "ENTRY_PENDING";
    idle.near = site.id;
    if (!within && site.polygon?.length && clearance(p, site.polygon) > p.accuracy) idle.approached = p.timestamp;
  }
  if (!site.polygon?.length || clearance(p, site.polygon) <= p.accuracy + 2) return idle;
  // Entry requires an outside approach followed by fixes confidently inside near the same door.
  if (
    building ? within : !within || !near || !(idle.approached != null && p.timestamp - idle.approached < 45000)
  )
    return idle;
  const count = state.candidate === site.id && state.last && p.timestamp - state.last <= rules.gap ? state.count + 1 : 1;
  const first = count === 1 ? p.timestamp : state.first;
  if (count >= rules.readings && p.timestamp - first >= rules.dwell)
    return checkpoint(building ? null : site.id, now);
  return { ...idle, count, first, mode: building ? "EXIT_PENDING" : "ENTRY_PENDING" };
}
