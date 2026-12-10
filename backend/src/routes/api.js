import { Router } from "express";
import { pool } from "../config/db.js";
import { getFaculty, getFloors, getPlaces, searchPlaces } from "../repositories/campus.js";
import { findRoute } from "../services/routing.js";
import { locate } from "../services/locate.js";
import { badRequest, isId, wrap } from "../middleware/http.js";

export const api = Router();

api.get("/health", wrap(async (_req, res) => { await pool.query("SELECT 1"); res.json({ ok: true, database: "connected" }); }));
api.get("/floors", wrap(async (_req, res) => res.json(await getFloors())));
api.get("/places", wrap(async (_req, res) => res.json(await getPlaces())));
api.get("/faculty", wrap(async (_req, res) => res.json(await getFaculty())));

api.get("/search", wrap(async (req, res) => {
  const q = String(req.query.q ?? "");
  if (q.length > 80) return badRequest(res, "query too long");
  res.json(await searchPlaces(q));
}));

api.post("/route", wrap(async (req, res) => {
  const { startNodeId, endNodeId, accessible = false } = req.body ?? {};
  if (!isId(startNodeId) || !isId(endNodeId)) return badRequest(res, "startNodeId and endNodeId must be valid node ids");
  if (typeof accessible !== "boolean") return badRequest(res, "accessible must be true or false");
  res.json(findRoute({ startNodeId, endNodeId, accessible }));
}));

// body: { qr } | { beacons:[{id,rssi}] } | { gps:{lat,lng,accuracy} }
api.post("/locate", wrap(async (req, res) => {
  const { qr, beacons, gps } = req.body ?? {};
  if (qr !== undefined && typeof qr !== "string") return badRequest(res, "qr must be a string");
  if (beacons !== undefined && (!Array.isArray(beacons) || beacons.length > 30 ||
      beacons.some((b) => typeof b?.id !== "string" || typeof b?.rssi !== "number"))) return badRequest(res, "beacons must be [{id, rssi}]");
  if (gps !== undefined && !["lat", "lng", "accuracy"].every((k) => typeof gps?.[k] === "number")) return badRequest(res, "gps must be {lat, lng, accuracy}");
  res.json(locate({ qr, beacons, gps }));
}));
