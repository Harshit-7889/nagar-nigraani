import express from "express";
import mongoose from "mongoose";
import { connectDatabase } from "./config/db.js";
import { servicePort } from "./config/services.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { logger } from "./utils/logger.js";

export async function startService(name, routes, startTasks) {
  const port = servicePort(name);
  await connectDatabase();
  const app = express();
  app.disable("x-powered-by");
  app.get("/api/health", (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ service: name, status: ready ? "ok" : "unavailable" });
  });
  app.use(express.json({ limit: "15mb" }));
  for (const [path, router] of routes) app.use(path, router);
  app.use(notFoundHandler, errorHandler);

  const server = app.listen(port, process.env.SERVICE_HOST || "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const stopTasks = startTasks?.();
  process.send?.("ready");
  logger.info(name + " listening on port " + port);
  async function shutdown() {
    const closed = new Promise(resolve => server.close(resolve));
    await Promise.all([closed, stopTasks?.()]);
    await mongoose.disconnect();
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

export function startupFailed(error) {
  logger.error("Service startup failed", error.code || error.name);
  process.exit(1);
}
