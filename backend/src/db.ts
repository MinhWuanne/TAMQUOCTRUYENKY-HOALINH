import mysql from "mysql2/promise";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Copy backend/.env.example to backend/.env and configure MySQL.");
}

const databaseUrl = new URL(process.env.DATABASE_URL);
export const db = mysql.createPool({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: databaseUrl.pathname.replace(/^\\//, ""),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
});

export async function verifyDatabaseConnection(): Promise<void> {
  await db.query("SELECT 1");
}
