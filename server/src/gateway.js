import http from "node:http";
import https from "node:https";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import { env } from "@nagar/runtime/config/env.js";
import { services, serviceUrl } from "@nagar/runtime/config/services.js";
import { logger } from "@nagar/runtime/utils/logger.js";
import { notFoundHandler } from "@nagar/runtime/middleware/errorHandler.js";
import healthRoutes from "./routes/healthRoutes.js";

const gateway = express();
gateway.disable("x-powered-by");
gateway.use(cors({ origin: env.corsOrigin }));
gateway.use(morgan("dev"));
gateway.use("/api/health", healthRoutes);

function proxyTo(name) {
  const target = new URL(serviceUrl(name));
  const transport = target.protocol === "https:" ? https : http;
  return (req, res) => {
    const headers = {};
    for (const key of ["authorization", "content-type", "content-length", "idempotency-key", "if-none-match"]) {
      if (req.headers[key] !== undefined) headers[key] = req.headers[key];
    }
    const upstream = transport.request(target, {
      method: req.method,
      path: req.originalUrl,
      headers,
      timeout: 30000,
    }, response => {
      res.status(response.statusCode);
      for (const key of ["content-type", "cache-control", "etag", "retry-after"]) {
        if (response.headers[key]) res.set(key, response.headers[key]);
      }
      response.on("error", () => res.destroy());
      response.pipe(res);
    });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => {
      if (res.headersSent) return res.destroy();
      res.status(503).json({ message: "Service temporarily unavailable. Please try again." });
    });
    res.on("close", () => {
      if (!res.writableFinished) upstream.destroy();
    });
    req.pipe(upstream);
  };
}

for (const [name, service] of Object.entries(services)) {
  gateway.use(service.paths, proxyTo(name));
}
gateway.use(notFoundHandler);
const server = gateway.listen(Number(env.port), process.env.GATEWAY_HOST || "127.0.0.1", () => {
  logger.info("API gateway listening on port " + env.port);
});
process.once("SIGTERM", () => server.close());
process.once("SIGINT", () => server.close());
