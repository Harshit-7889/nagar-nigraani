import { logger } from "../utils/logger.js";
export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.code === 11000) return res.status(409).json({ message: "Record already exists" });
  if (["CastError", "ValidationError"].includes(err.name)) {
    return res.status(400).json({ message: "Invalid field or identifier" });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON" });
  const status = err.statusCode || 500;
  if (status >= 500) {
    logger.error("Request failed", req.method, err.name);
    return res.status(status).json({ message: "Service unavailable. Please try again." });
  }
  res.status(status).json({ message: err.message });
}
