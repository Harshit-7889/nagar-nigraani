import { startService, startupFailed } from "@nagar/runtime/http.js";
import authRoutes from "./auth/authRoutes.js";
import userRoutes from "./users/userRoutes.js";

startService("auth", [
  ["/api/auth", authRoutes],
  ["/api/users", userRoutes],
]).catch(startupFailed);
