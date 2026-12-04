import "dotenv/config";
import mysql from "mysql2/promise";

export const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "zapateria",
  decimalNumbers: true, // DECIMAL llega como número (189900) y no como texto ("189900.00")
});
