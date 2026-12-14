import * as demo from "./demo.js";

/**
 * Local development uses the MySQL API. A production build without VITE_API_URL
 * uses the read-only static demonstration data instead.
 */
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true" || (import.meta.env.PROD && !API);

async function http(path, options) {
  if (import.meta.env.PROD && !API && !DEMO_MODE) {
    throw new Error("VITE_API_URL is required to connect this production website to the backend.");
  }
  if (import.meta.env.PROD && API && !API.startsWith("https://")) {
    throw new Error("VITE_API_URL must use HTTPS in production.");
  }
  const res = await fetch(`${API}/api${path}`, { headers: { "Content-Type": "application/json" }, ...options });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}
const post = (path, body) => http(path, { method: "POST", body: JSON.stringify(body) });

export const getFloors = (buildingId) => DEMO_MODE
  ? demo.getFloors(buildingId)
  : http(`/floors${buildingId ? `?buildingId=${encodeURIComponent(buildingId)}` : ""}`);
export const listPlaces = () => DEMO_MODE ? demo.listPlaces() : http("/places");
export const listFaculty = () => DEMO_MODE ? demo.listFaculty() : http("/faculty");
export const search = (q) => DEMO_MODE ? demo.search(q) : http(`/search?q=${encodeURIComponent(q)}`);
export const getRoute = (p) => DEMO_MODE ? demo.getRoute(p) : post("/route", p);
/** input: { qr } | { beacons:[{id,rssi}] } | { gps:{lat,lng,accuracy} } */
export const locate = (input) => DEMO_MODE ? demo.locate(input) : post("/locate", input);
export const getBuildings = () => DEMO_MODE ? demo.getBuildings() : http("/buildings");
export const getBuildingFloors = (id) => DEMO_MODE
  ? demo.getBuildingFloors(id)
  : http(`/buildings/${encodeURIComponent(id)}/floors`);
export const getOutdoorMap = () => DEMO_MODE ? demo.getOutdoorMap() : http("/outdoor");
export const updateGpsPosition = (position) => DEMO_MODE ? demo.updateGpsPosition(position) : post("/gps/update", position);
export const submitWifiPosition = (body) => DEMO_MODE ? demo.wifiUnavailable() : post("/wifi/position", body);
export const pairWifiSession = () => DEMO_MODE ? demo.wifiUnavailable() : post("/positioning/pair", {});
export const getWifiSessionPosition = (id, token) => DEMO_MODE ? demo.wifiUnavailable() : http(
  `/positioning/sessions/${encodeURIComponent(id)}/position`,
  { headers: { Authorization: `Bearer ${token}` } },
);
