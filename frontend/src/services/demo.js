import { findDemoRoute } from "./demo-routing.js";

const documents = new Map();

function readDocument(name) {
  if (!documents.has(name)) {
    const request = fetch(`/demo-data/${name}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load static campus data (${response.status}).`);
        return response.json();
      })
      .catch((error) => {
        documents.delete(name);
        throw error;
      });
    documents.set(name, request);
  }
  return documents.get(name);
}

export async function getFloors(buildingId) {
  const floors = await readDocument("floors");
  return buildingId ? floors.filter((floor) => floor.buildingId === buildingId) : floors;
}

export const listPlaces = () => readDocument("places");
export const listFaculty = () => readDocument("faculty");
export const getBuildings = () => readDocument("buildings");
export const getOutdoorMap = () => readDocument("outdoor");

export async function getBuildingFloors(buildingId) {
  const floors = await getFloors(buildingId);
  return floors.map((floor) => ({
    id: floor.id,
    name: floor.name,
    shortName: floor.short,
    dept: floor.dept,
    verificationStatus: floor.verificationStatus,
  }));
}

export async function search(query) {
  const rawTokens = String(query).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  const wantsClassrooms = rawTokens.some((token) => token === "classroom" || token === "classrooms");
  const synonyms = { laboratory: "lab", laboratories: "lab" };
  const tokens = rawTokens
    .filter((token) => token !== "classroom" && token !== "classrooms")
    .map((token) => synonyms[token] || token);
  if (!tokens.length && !wantsClassrooms) return [];

  const groups = await listPlaces();
  const candidates = groups.flatMap((group) => group.items.map((item) => ({
    hit: item,
    searchable: [
      item.title, item.alias, item.subtitle, item.kind, item.buildingId,
      item.name, item.role, item.roomName, group.floorName, group.buildingId,
    ].filter(Boolean).join(" ").toLowerCase(),
  })));
  const first = rawTokens[0] || "";
  return candidates
    .filter(({ hit, searchable }) =>
      tokens.every((token) => searchable.includes(token)) &&
      (!wantsClassrooms || (hit.type === "room" && /^[A-Z]\d{3}$/.test(hit.title))))
    .sort((a, b) => {
      const aRank = a.hit.title.toLowerCase().startsWith(first) ? 0 : a.hit.type === "person" ? 0.5 : 1;
      const bRank = b.hit.title.toLowerCase().startsWith(first) ? 0 : b.hit.type === "person" ? 0.5 : 1;
      return aRank - bRank;
    })
    .slice(0, 8)
    .map(({ hit }) => hit);
}

export async function getRoute({ startNodeId, endNodeId, accessible = false }) {
  const { nodes, edges, floors } = await readDocument("graph");
  return findDemoRoute({ nodes, edges, floors, startNodeId, endNodeId, accessible });
}

export async function locate({ qr, beacons, gps } = {}) {
  if (qr) {
    let nodeId = String(qr).trim();
    try { nodeId = new URL(nodeId).searchParams.get("start") || nodeId; } catch { /* bare node ID */ }
    const { nodes, floors } = await readDocument("graph");
    const node = nodes.find((candidate) => candidate.id === nodeId);
    if (!node) return { resolved: false, reason: "unknown-qr" };
    return {
      resolved: true,
      source: "qr",
      mode: "QR_CHECKPOINT",
      confidence: 1,
      nodeId,
      floorId: node.floorId ?? null,
      buildingId: node.buildingId ?? null,
      title: node.name || node.via || "Campus location",
      subtitle: floors.find((floor) => floor.id === node.floorId)?.name || "Campus outdoor map",
    };
  }
  if (Array.isArray(beacons) && beacons.length) return { resolved: false, reason: "no-known-beacon" };
  if (gps) return { resolved: false, reason: "gps-not-configured" };
  return { resolved: false, reason: "no-signal" };
}

export function updateGpsPosition(position) {
  const { lat, lng, accuracy, heading, speed, timestamp } = position;
  if (![lat, lng, accuracy].every(Number.isFinite)) throw new Error("The browser GPS reading is invalid.");
  return Promise.resolve({
    mode: "OUTDOOR_GPS",
    status: "alignment-pending",
    rawPosition: {
      lat,
      lng,
      accuracy,
      heading: Number.isFinite(heading) ? heading : null,
      speed: Number.isFinite(speed) ? speed : null,
      timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(),
    },
    filteredPosition: null,
    snappedPosition: null,
    alignment: "pending-survey",
  });
}

export function wifiUnavailable() {
  return Promise.reject(new Error("Indoor Wi-Fi positioning is disabled in this read-only demo; it requires the database-backed service and physical calibration."));
}
