import mysql from "mysql2/promise";
import "dotenv/config";

const host = process.env.DB_HOST || "localhost";
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);

export const dbConfig = {
  host,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "campusnav",
  // MySQL 8 logins (caching_sha2_password) need TLS or this flag. Fine on your own computer (default for localhost);
  // for a hosted database set DB_SSL=true instead.
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY ? process.env.DB_ALLOW_PUBLIC_KEY === "true" : isLocal,
  ...(process.env.DB_SSL === "true" && { ssl: { rejectUnauthorized: true } }),
};

// decimalNumbers: DECIMAL columns come back as numbers (not strings)
export const pool = mysql.createPool({ ...dbConfig, waitForConnections: true, connectionLimit: 10, decimalNumbers: true });