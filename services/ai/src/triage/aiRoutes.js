import { Router } from "express";
import { classifyComplaint } from "./aiController.js";
import { authenticate, authorize } from "@nagar/runtime/auth/auth.js";

const router = Router();

router.post(
  "/classify-complaint",
  authenticate,
  authorize("citizen", "official"),
  classifyComplaint
);

export default router;
