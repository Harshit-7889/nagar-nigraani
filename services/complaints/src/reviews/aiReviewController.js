import { asyncHandler } from "@nagar/runtime/utils/apiError.js";
import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { reviewComplaint } from "./reviewService.js";

export const getAIReviewQueue = asyncHandler(async (req, res) => {
  const filter = { status: "Pending Review" };
  const page = Math.max(0, Math.min(10000, parseInt(req.query.page, 10) || 0));
  const [entries, pendingCount] = await Promise.all([
    Complaint.find(filter)
      .select("+evidence")
      .sort({ urgent: -1, createdAt: 1, _id: 1 })
      .skip(page * 8)
      .limit(8)
      .lean(),
    Complaint.countDocuments(filter),
  ]);
  res.json({ entries, pendingCount });
});

export const reviewAIAssessment = asyncHandler(async (req, res) => {
  const complaint = await reviewComplaint(req.params.id, req.user.id, req.body);
  res.json({ complaint });
});
