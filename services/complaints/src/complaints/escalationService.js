import { Complaint } from "@nagar/runtime/complaints/Complaint.js";

export async function runEscalationSweep() {
  const now = new Date();

  const result = await Complaint.updateMany(
    {
      triageState: { $nin: ["queued","review","clarify"] },
      escalated: false,
      dueAt: { $lt: now },
      status: { $in: ["Assigned"] },
    },
    {
      $set: {
        escalated: true,
        escalatedAt: now,
      },
    }
  );

  return {
    matchedCount: result.matchedCount || 0,
    modifiedCount: result.modifiedCount || 0,
  };
}
