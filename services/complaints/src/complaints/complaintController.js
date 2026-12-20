import { applyEscalationUpdates } from "./complaintEscalation.js";
import { field, requireInput, mediaUrl } from "@nagar/runtime/utils/validation.js";
import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { ComplaintEvent } from "./ComplaintEvent.js";
import { Notification } from "@nagar/runtime/notifications/Notification.js";
import { User } from "@nagar/runtime/users/User.js";
import { COMPLAINT_TAXONOMY } from "@nagar/contracts/taxonomy";
import { awardPoints } from "@nagar/runtime/rewards/gamification.js";
import { ApiError, asyncHandler } from "@nagar/runtime/utils/apiError.js";

import { isWithinPune } from "@nagar/contracts/pune";
import { submitComplaint } from "./submission.js";
import { listResidentReports, listWorkQueue } from "./complaintRepository.js";

async function createNotification({ userId, complaintId, type, message }) {
  if (!userId || !message) return;

  await Notification.create({
    userId,
    complaintId,
    type: type || "GENERAL",
    message: String(message).trim(),
  });
}

export const getComplaintTaxonomy = asyncHandler(async (_req, res) => {
  res.status(200).json({ taxonomy: COMPLAINT_TAXONOMY });
});

export const createComplaint = asyncHandler(async (req, res) => {
  const complaint = await submitComplaint(req.body, req.user.id, req.get("Idempotency-Key"));
  res.status(201).json({ complaint });
});

export const listComplaints = asyncHandler(async (req, res) => {
  const {
    status,
    category,
    severity,
    department,
    zone,
    escalated,
    nearLng,
    nearLat,
    maxDistance = 3000,
  } = req.query;

  requireInput([status, category, severity, department, zone, escalated, nearLng, nearLat, maxDistance]
    .every(value => value === undefined || typeof value === "string" || typeof value === "number"),
    "Invalid filter");
  if (nearLng !== undefined || nearLat !== undefined) {
    requireInput(isWithinPune(Number(nearLat), Number(nearLng)) && Number(maxDistance) > 0 &&
      Number(maxDistance) <= 50000, "Invalid location filter");
  }
  const query = { status: { $ne: "Pending Review" } };
  if (status && status !== "Pending Review") query.status = status;
  if (category) query.category = category;
  if (severity) query.severity = severity;
  if (department) query.department = department;
  if (zone) query.zone = zone;
  if (escalated === "true" || escalated === "false") {
    query.escalated = escalated === "true";
  }

  if (nearLng && nearLat) {
    query.location = {
      $near: {
        $geometry: {
          type: "Point",
          coordinates: [Number(nearLng), Number(nearLat)],
        },
        $maxDistance: Number(maxDistance),
      },
    };
  }

  await applyEscalationUpdates();

  const complaints = await listWorkQueue(query);
  res.status(200).json({ complaints });
});

export const listMyComplaints = asyncHandler(async (req, res) => {
  const page = Number(req.query.page ?? 1);
  requireInput(Number.isSafeInteger(page) && page >= 1 && page <= 10000, "Invalid page");
  await applyEscalationUpdates({ createdBy: req.user.id });
  const limit = 20;
  const complaints = await listResidentReports(req.user.id, page, limit);
  res.status(200).json({ complaints: complaints.slice(0, limit), hasMore: complaints.length > limit });
});

export const getComplaintEvents = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const complaint = await Complaint.findById(id).select("createdBy");
  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (req.user.role === "citizen" && complaint.createdBy.toString() !== req.user.id) {
    throw new ApiError(403, "Not authorized to view this complaint timeline");
  }

  const events = await ComplaintEvent.find({ complaintId: id })
    .sort({ createdAt: -1 })
    .populate("actorId", "name role");

  res.status(200).json({ events });
});

export const updateComplaintStatus = asyncHandler(async (req, res) => {
  requireInput(req.body.status === "Resolved", "Only assigned reports can be resolved");
  const resolutionNote = field(req.body.note, "Resolution note", 1000);
  const changes = {
    status: "Resolved",
    resolvedAt: new Date(),
    resolvedBy: req.user.id,
    resolutionNote,
    escalated: false,
    escalatedAt: null,
  };
  if (req.body.resolutionProofUrl) changes.resolutionProofUrl = mediaUrl(req.body.resolutionProofUrl);
  const complaint = await Complaint.findOneAndUpdate(
    { _id: req.params.id, status: "Assigned" },
    { $set: changes },
    { new: true, runValidators: true },
  );
  if (!complaint) throw new ApiError(409, "Only assigned reports can be resolved");
  await ComplaintEvent.create({
    complaintId: complaint._id,
    actorId: req.user.id,
    eventType: "Resolved",
    fromStatus: "Assigned",
    toStatus: "Resolved",
    note: resolutionNote,
  });
  await createNotification({
    userId: complaint.createdBy,
    complaintId: complaint._id,
    type: "RATING_REQUEST",
    message: "Your complaint was resolved. You can now rate the outcome.",
  });
  res.json({ complaint });
});

export const addComplaintComment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const comment = field(req.body.comment, "Comment", 1000);
  const complaint = await Complaint.findById(id);
  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  const user = await User.findById(req.user.id).select("name");
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (complaint.triageState === "clarify" && String(complaint.createdBy) === req.user.id) {
    complaint.triageState = "review";
    complaint.reviewVersion += 1;
    complaint.$where = { triageState: "clarify" };
  }
  complaint.comments.push({
    authorId: req.user.id,
    authorName: user.name,
    comment: comment.trim(),
    timestamp: Date.now(),
  });
  await complaint.save();

  await awardPoints({
    userId: req.user.id,
    action: "COMMENT_ADDED",
    complaintId: complaint._id,
    context: { comment: comment.trim() },
  });

  await ComplaintEvent.create({
    complaintId: complaint._id,
    actorId: req.user.id,
    eventType: "CommentAdded",
    note: "Comment added",
  });

  res.status(201).json({ complaint });
});

export const submitCitizenRating = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rating } = req.body;

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, "rating must be between 1 and 5");
  }

  const complaint = await Complaint.findById(id);
  if (!complaint) {
    throw new ApiError(404, "Complaint not found");
  }

  if (complaint.createdBy.toString() !== req.user.id) {
    throw new ApiError(403, "Only complaint creator can rate");
  }

  if (complaint.citizenRating !== null && complaint.citizenRating !== undefined) {
    throw new ApiError(409, "Rating already submitted for this complaint");
  }

  const rated = await Complaint.findOneAndUpdate(
    { _id: complaint._id, status: "Resolved", citizenRating: null },
    { $set: { citizenRating: rating } },
    { new: true },
  );
  if (!rated) throw new ApiError(409, "Only unrated resolved complaints can be rated");

  await awardPoints({
    userId: req.user.id,
    action: "RATING_SUBMITTED",
    complaintId: complaint._id,
    context: { rating: Number(rating) },
  });

  await ComplaintEvent.create({
    complaintId: complaint._id,
    actorId: req.user.id,
    eventType: "Rated",
    note: `Citizen rating submitted: ${rating}`,
  });

  res.status(200).json({ complaint: rated });
});

