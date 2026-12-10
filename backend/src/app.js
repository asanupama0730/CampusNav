import express from "express";
import cors from "cors";
import { api } from "./routes/api.js";
import { errorHandler } from "./middleware/http.js";

const origins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);

export const app = express();
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: "50kb" }));
app.use("/api", api);
app.use((_req, res) => res.status(404).json({ error: "not found" }));
app.use(errorHandler);
