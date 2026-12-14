// npm run db:init  -> creates the database, tables and loads the Admin Block data (database/schema.sql + seed.sql)
import "dotenv/config";
import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";
import { dbConfig } from "../src/config/db.js";

const dir = new URL("../../database/", import.meta.url);
const db = dbConfig.database;
const useDb = (sql) => sql.replace(/(CREATE DATABASE IF NOT EXISTS |USE )campusnav\b/g, `$1${db}`);

const conn = await mysql.createConnection({ ...dbConfig, database: undefined, multipleStatements: true });
try {
  await conn.query(useDb(readFileSync(new URL("schema.sql", dir), "utf8")));
  await conn.query(useDb(readFileSync(new URL("seed.sql", dir), "utf8")));
  const [[c]] = await conn.query(`SELECT (SELECT COUNT(*) FROM nodes) AS nodes, (SELECT COUNT(*) FROM edges) AS edges, (SELECT COUNT(*) FROM rooms) AS rooms`);
  console.log(`Database "${db}" ready: ${c.rooms} rooms, ${c.nodes} nodes, ${c.edges} edges.`);
} catch (err) {
  console.error("Database setup failed:", err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
