import { startService, startupFailed } from "@nagar/runtime/http.js";
import complaintRoutes from "./complaints/complaintRoutes.js";
import reviewRoutes from "./reviews/reviewRoutes.js";
import { startScheduler } from "./scheduler.js";

startService("complaints", [
  ["/api/complaints", complaintRoutes],
  ["/api/ai", reviewRoutes],
], startScheduler).catch(startupFailed);
