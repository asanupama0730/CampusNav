import express from "express";
import cors from "cors";
import { api } from "./routes/api.js";
import { errorHandler } from "./middleware/http.js";
import { apiRateLimit } from "./middleware/rateLimit.js";

const origins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
if (process.env.NODE_ENV === "production" && !origins.length) {
  throw new Error("CORS_ORIGIN must contain the deployed frontend origin in production.");
}

export const app = express();
app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: "256kb" }));
app.use("/api", apiRateLimit);
app.use("/api", api);
app.use((_req, res) => res.status(404).json({ error: "not found" }));
app.use(errorHandler);
