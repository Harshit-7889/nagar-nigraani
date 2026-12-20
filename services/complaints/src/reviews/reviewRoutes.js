import { Router } from "express";
import { getAIReviewQueue, reviewAIAssessment } from "./aiReviewController.js";
import { authenticate, authorize } from "@nagar/runtime/auth/auth.js";

const router = Router();

router.get(
  "/review-queue",
  authenticate,
  authorize("official"),
  getAIReviewQueue
);

router.patch(
  "/review-queue/:id/review",
  authenticate,
  authorize("official"),
  reviewAIAssessment
);

export default router;
