import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { ComplaintEvent } from "../complaints/ComplaintEvent.js";
import { Notification } from "@nagar/runtime/notifications/Notification.js";
import { ApiError } from "@nagar/runtime/utils/apiError.js";
import { requireInput, field } from "@nagar/runtime/utils/validation.js";
import { release } from "../complaints/intake.js";
import { DEPARTMENTS, SLA_HOURS_BY_SEVERITY } from "@nagar/contracts/rules";

export async function reviewComplaint(id, actorId, input) {
  const { decision, reviewNote, department, severity, version } = input;
  requireInput(
    ["approve", "reject", "clarify"].includes(decision) && Number.isInteger(version),
    "Invalid review",
  );
  const note =
    decision === "approve" && !reviewNote ? "Approved" : field(reviewNote, "Review reason", 600);
  const c = await Complaint.findById(id);
  if (!c) throw new ApiError(404, "Report not found");
  if (String(c.createdBy) === actorId) throw new ApiError(403, "Cannot review your own report");
  const now = new Date();
  let changes;
  if (decision === "approve") {
    requireInput(
      DEPARTMENTS.includes(department) &&
        typeof severity === "string" &&
        Object.hasOwn(SLA_HOURS_BY_SEVERITY, severity),
      "Invalid department or severity",
    );
    changes = release(c, department, severity);
  } else if (decision === "reject") {
    changes = {
      triageState: "rejected",
      status: "Rejected",
      rejectedAt: now,
      rejectedBy: actorId,
      rejectionNote: note,
    };
  } else changes = { triageState: "clarify" };
  const log = {
    decision,
    note,
    actor: actorId,
    at: now,
    department: changes.department,
    severity: changes.severity,
  };
  const updated = await Complaint.findOneAndUpdate(
    { _id: c._id, status: "Pending Review", reviewVersion: version },
    { $set: { ...changes, reviewNote: note }, $inc: { reviewVersion: 1 }, $push: { reviewLog: log } },
    { new: true, runValidators: true },
  );
  if (!updated) throw new ApiError(409, "Report changed. Refresh the queue.");
  const message =
    {
      approve: "Routed to " + updated.department,
      reject: "Rejected",
      clarify: "More information requested",
    }[decision] +
    " — " +
    note;
  await ComplaintEvent.create({
    complaintId: c._id,
    actorId: actorId,
    eventType: decision === "approve" ? "Assigned" : "StatusChanged",
    fromStatus: c.status,
    toStatus: updated.status,
    note: message,
  });
  await Notification.create({ complaintId: c._id, userId: c.createdBy, type: "STATUS_UPDATED", message });
  return updated;
}
