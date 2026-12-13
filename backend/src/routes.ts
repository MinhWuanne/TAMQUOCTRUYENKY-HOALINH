import { Router } from "express";
import { login, logout, me, register, requireAuth } from "./auth.js";
import { db } from "./db.js";
import type { RowDataPacket } from "mysql2";

type ServerRow = RowDataPacket & {
  id: string;
  code: string;
  name: string;
  status: "OPEN" | "MAINTENANCE" | "CLOSED";
};

export const apiRouter = Router();

apiRouter.post("/auth/register", register);
apiRouter.post("/auth/login", login);
apiRouter.post("/auth/logout", logout);
apiRouter.get("/auth/me", requireAuth, me);

apiRouter.get("/servers", async (_req, res) => {
  const [rows] = await db.query<ServerRow[]>(
    "SELECT id, code, name, status FROM game_servers WHERE status <> 'CLOSED' ORDER BY sort_order ASC, created_at ASC",
  );
  res.json({ servers: rows });
});
