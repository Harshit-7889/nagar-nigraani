import { startService, startupFailed } from "@nagar/runtime/http.js";
import aiRoutes from "./triage/aiRoutes.js";
import { startWorker } from "./triage/worker.js";

startService("ai", [
  ["/api/ai", aiRoutes],
], startWorker).catch(startupFailed);
