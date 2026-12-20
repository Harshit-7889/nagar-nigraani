import { logger } from "@nagar/runtime/utils/logger.js";
import { startWorker } from "@nagar/ai/triage/worker.js";
import app from "./app.js";
import { connectDatabase } from "@nagar/runtime/config/db.js";
import { ConfigError, env } from "@nagar/runtime/config/env.js";
import { startScheduler } from "@nagar/complaints/scheduler.js";

async function bootstrap() {
  await connectDatabase();
  if (!process.argv.includes("--api-only")) startWorker();
  startScheduler();

  app.listen(env.port, () => {
    logger.info(`API server running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((error) => {
  logger.error("Failed to start server", error instanceof ConfigError
    ? error.message : "Check database availability and configuration.");
  process.exit(1);
});
