/**
 * All data comes from the Node/Express backend, which reads MySQL.
 * Local development: Vite forwards /api to http://localhost:5000 (see vite.config.js).
 * Deployed: set VITE_API_URL to the backend address, e.g. https://campusnav-api.onrender.com
 */
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function http(path, options) {
  const res = await fetch(`${API}/api${path}`, { headers: { "Content-Type": "application/json" }, ...options });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}
const post = (path, body) => http(path, { method: "POST", body: JSON.stringify(body) });

export const getFloors = () => http("/floors");
export const listPlaces = () => http("/places");
export const listFaculty = () => http("/faculty");
export const search = (q) => http(`/search?q=${encodeURIComponent(q)}`);
export const getRoute = (p) => post("/route", p);
/** input: { qr } | { beacons:[{id,rssi}] } | { gps:{lat,lng,accuracy} } */
export const locate = (input) => post("/locate", input);
