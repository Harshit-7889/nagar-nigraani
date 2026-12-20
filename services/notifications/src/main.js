import { startService, startupFailed } from "@nagar/runtime/http.js";
import notificationRoutes from "./notifications/notificationRoutes.js";

startService("notifications", [
  ["/api/notifications", notificationRoutes],
]).catch(startupFailed);
