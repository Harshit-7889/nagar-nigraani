import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: fileURLToPath(new URL("../../../server/.env", import.meta.url)) });

export const env = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_LOOPBACK_HOST
    ? process.env.MONGODB_URI?.replace(
      /^(mongodb:\/\/(?:[^/@]+@)?)(?:localhost|127\.0\.0\.1)(?=[:/]|$)/i,
      "$1" + process.env.MONGO_LOOPBACK_HOST
    )
    : process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
};

export class ConfigError extends Error {}

export function validateConfig(config = env) {
  for (const [name, value] of [
    ["JWT_SECRET", config.jwtSecret],
    ["MONGODB_URI", config.mongoUri],
  ]) {
    if (!value?.trim()) throw new ConfigError(`${name} is required`);
  }
  if (!Number.isInteger(Number(config.port)) || config.port < 1 || config.port > 65535) {
    throw new ConfigError("PORT must be an integer between 1 and 65535");
  }
}
