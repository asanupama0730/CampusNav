import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../src/config/db.js";
import {
  getBuildings,
  getFaculty,
  getFloors,
  getOutdoorMap,
  getPlaces,
} from "../src/repositories/campus.js";
import { graph, loadGraph } from "../src/services/graph.js";

const outputDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../frontend/public/demo-data");

try {
  await loadGraph();
  const [floors, places, faculty, buildings, outdoor] = await Promise.all([
    getFloors(),
    getPlaces(),
    getFaculty(),
    getBuildings(),
    getOutdoorMap(),
  ]);
  const campusGraph = graph();
  const files = {
    "floors.json": floors,
    "places.json": places,
    "faculty.json": faculty.map(({ email, ...person }) => person),
    "buildings.json": buildings,
    "outdoor.json": {
      ...outdoor,
      geographicAlignment: "pending-survey",
      nodes: outdoor.nodes.map((node) => ({
        ...node,
        latitude: null,
        longitude: null,
      })),
    },
    "graph.json": {
      floors: campusGraph.floors,
      nodes: campusGraph.nodes,
      edges: campusGraph.edges,
    },
    "meta.json": {
      mode: "read-only-demo",
      generatedAt: new Date().toISOString(),
      gpsAlignment: "pending-survey",
      wifiPositioning: "disabled-without-database-and-physical-calibration",
      floorCount: floors.length,
      roomCount: places.reduce((count, group) => count + group.items.filter((item) => item.type === "room").length, 0),
      nodeCount: campusGraph.nodes.length,
      edgeCount: campusGraph.edges.length,
    },
  };

  await mkdir(outputDirectory, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(resolve(outputDirectory, name), `${JSON.stringify(content, null, 2)}\n`, "utf8");
  }

  console.log(`Exported ${floors.length} floors, ${files["meta.json"].roomCount} rooms, ${campusGraph.nodes.length} nodes, and ${campusGraph.edges.length} edges to frontend/public/demo-data.`);
} catch (error) {
  console.error("Could not export the local campus data:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
