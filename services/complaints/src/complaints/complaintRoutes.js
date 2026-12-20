import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { asyncHandler, ApiError } from "@nagar/runtime/utils/apiError.js";
import { getAnalyticsSummary, getHeatmap } from "../analytics/analyticsController.js";
import { Router } from "express";
import {
  addComplaintComment,
  createComplaint,
  getComplaintEvents,
  getComplaintTaxonomy,
  listComplaints,
  listMyComplaints,
  submitCitizenRating,
  updateComplaintStatus,
} from "./complaintController.js";
import { authenticate, authorize } from "@nagar/runtime/auth/auth.js";

const router = Router();


router.get("/taxonomy", authenticate, authorize("citizen", "official"), getComplaintTaxonomy);
router.get("/analytics/summary", authenticate, authorize("official"), getAnalyticsSummary);
router.post("/", authenticate, authorize("citizen", "official"), createComplaint);
router.get("/", authenticate, authorize("official"), listComplaints);
router.get("/mine", authenticate, authorize("citizen", "official"), listMyComplaints);
router.get(
  "/:id/evidence",
  authenticate,
  asyncHandler(async (req, res) => {
    const c = await Complaint.findById(req.params.id).select("createdBy triageState +evidence");
    if (
      !c?.evidence ||
      !(
        String(c.createdBy) === req.user.id ||
        req.user.role === "official"
      )
    )
      throw new ApiError(404, "Photo unavailable");
    res.set("Cache-Control", "private, no-store").json({ photo: c.evidence });
  }),
);
router.get("/:id/events", authenticate, authorize("citizen", "official"), getComplaintEvents);
router.get("/heatmap", authenticate, authorize("official"), getHeatmap);
router.patch(
  "/:id/status",
  authenticate,
  authorize("official"),
  updateComplaintStatus,
);
router.post(
  "/:id/comments",
  authenticate,
  authorize("citizen", "official"),
  addComplaintComment,
);
router.post("/:id/rating", authenticate, authorize("citizen", "official"), submitCitizenRating);

export default router;
