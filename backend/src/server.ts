import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { apiRouter } from "./routes.js";
import { db } from "./db.js";
import { adminRouter } from "./admin-routes.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "32kb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "TOO_MANY_ATTEMPTS", message: "Bạn thao tác quá nhanh. Vui lòng thử lại sau." },
});
app.use("/api/auth", authLimiter);
app.use("/api/admin/auth/login", authLimiter);

// Rate-limit all GM write requests; safe read requests are excluded.
const adminWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => !["POST", "PUT", "PATCH", "DELETE"].includes(req.method),
  message: { error: "ADMIN_WRITE_RATE_LIMIT", message: "Quá nhiều thao tác quản trị. Vui lòng thử lại sau." },
});
app.use("/api/admin", adminWriteLimiter);

app.get("/api/health", async (_req, res) => {
  let database = "unavailable";
  try {
    await db.query("SELECT 1");
    database = "connected";
  } catch {
    database = "disconnected";
  }
  res.status(database === "connected" ? 200 : 503).json({
    status: database === "connected" ? "ok" : "error",
    service: "tamquoc-api",
    database,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/admin", adminRouter);
app.use("/api", apiRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = process.env.NODE_ENV === "production" ? "Đã xảy ra lỗi máy chủ." : error instanceof Error ? error.message : "Unknown error";
  console.error(error);
  res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message });
});

app.listen(port, () => {
  console.log(`Tam Quoc API listening on http://localhost:${port}`);
});
