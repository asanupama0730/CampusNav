import "dotenv/config";
import { app } from "./app.js";
import { pool } from "./config/db.js";
import { loadGraph } from "./services/graph.js";

const port = process.env.PORT || 5000;
try {
  const g = await loadGraph();
  console.log(`Loaded ${g.floors.length} floors, ${g.nodes.length} nodes, ${g.edges.length} edges from MySQL`);
} catch (err) {
  console.error("Could not read the maps from MySQL:", err.message);
  console.error("Check backend/.env and run  npm run db:init  once to create the tables.");
  process.exit(1);
}
const every = Number(process.env.GRAPH_REFRESH_SECONDS || 0);
if (every > 0) setInterval(() => loadGraph().catch((e) => console.error("refresh failed:", e.message)), every * 1000).unref();

const server = app.listen(port, () => console.log(`CampusNav API on http://localhost:${port}`));
process.on("SIGINT", () => server.close(() => pool.end().then(() => process.exit(0))));
