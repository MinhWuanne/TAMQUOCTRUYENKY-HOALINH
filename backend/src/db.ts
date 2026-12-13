import mysql from "mysql2/promise";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Copy backend/.env.example to backend/.env and configure MySQL.");
}

export const db = mysql.createPool(process.env.DATABASE_URL, {
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
});

export async function verifyDatabaseConnection(): Promise<void> {
  await db.query("SELECT 1");
}
