import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { ComplaintEvent } from "./ComplaintEvent.js";
import { Notification } from "@nagar/runtime/notifications/Notification.js";

export async function applyEscalationUpdates(query = {}) {
  const now = new Date();
  const overdueComplaints = await Complaint.find(
    {
      ...query,
      triageState: { $nin: ["queued","review","clarify"] },
      escalated: false,
      dueAt: { $lt: now },
      status: { $in: ["Assigned"] },
    }
  ).select("_id createdBy assignedTo department zone");

  if (overdueComplaints.length === 0) {
    return;
  }

  const complaintIds = overdueComplaints.map((complaint) => complaint._id);

  await Complaint.updateMany(
    { _id: { $in: complaintIds } },
    {
      $set: {
        escalated: true,
        escalatedAt: now,
      },
    }
  );

  const escalationEvents = overdueComplaints.map((complaint) => ({
    complaintId: complaint._id,
    actorId: complaint.createdBy,
    eventType: "Escalated",
    note: "Complaint escalated due to SLA breach",
  }));

  if (escalationEvents.length > 0) {
    await ComplaintEvent.insertMany(escalationEvents);
  }

  const notifications = [];
  for (const complaint of overdueComplaints) {
    notifications.push({
      userId: complaint.createdBy,
      complaintId: complaint._id,
      type: "SLA_BREACHED",
      message: `Your complaint has been escalated due to SLA breach (${complaint.department} - ${complaint.zone}).`,
    });

    if (complaint.assignedTo && complaint.assignedTo.toString() !== complaint.createdBy.toString()) {
      notifications.push({
        userId: complaint.assignedTo,
        complaintId: complaint._id,
        type: "SLA_BREACHED",
        message: `Assigned complaint breached SLA and was escalated (${complaint.department} - ${complaint.zone}).`,
      });
    }
  }

  if (notifications.length > 0) {
    await Notification.insertMany(notifications);
  }
}

