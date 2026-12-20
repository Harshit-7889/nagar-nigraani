import { logger } from "@nagar/runtime/utils/logger.js";
import "dotenv/config";
import mongoose from "mongoose";
import { startWorker } from "@nagar/ai/triage/worker.js";

async function main() {
  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error("MONGODB_URI is required");
  }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  const stopWorker = startWorker({ keepAlive: true });
  logger.info("Triage worker connected to MongoDB");
  let stopping = false;

  async function stop() {
    if (stopping) return;
    stopping = true;
    try {
      await stopWorker();
      await mongoose.disconnect();
    } catch {
      logger.error("Triage worker shutdown failed");
      process.exitCode = 1;
    }
  }

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

main().catch(() => {
  logger.error("Triage worker could not start. Check MONGODB_URI and database availability.");
  process.exitCode = 1;
});
