import { logger } from "../utils/logger.js";
import mongoose from "mongoose";
import { env, validateConfig } from "./env.js";

export async function connectDatabase() {
  validateConfig();

  await mongoose.connect(env.mongoUri);
  logger.info("MongoDB connected");
}
