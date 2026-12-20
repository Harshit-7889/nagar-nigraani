import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { asyncHandler } from "@nagar/runtime/utils/apiError.js";
import { applyEscalationUpdates } from "../complaints/complaintEscalation.js";

const operational = { status: { $ne: "Pending Review" } };

export const getHeatmap = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 90 * 86400000);
  const points = await Complaint.find({ ...operational, createdAt: { $gte: since } },
    { "location.coordinates": 1, severity: 1, category: 1, status: 1, createdAt: 1 })
    .sort({ createdAt: -1 }).limit(1000).lean();

  const data = points.map((item) => ({
    lng: item.location.coordinates[0],
    lat: item.location.coordinates[1],
    severity: item.severity,
    category: item.category,
    status: item.status,
    createdAt: item.createdAt,
  }));

  res.status(200).json({ points: data });
});

export const getAnalyticsSummary = asyncHandler(async (_req, res) => {
  await applyEscalationUpdates();

  const totalComplaints = await Complaint.countDocuments(operational);
  const openComplaints = await Complaint.countDocuments({ ...operational, status: { $in: ["Assigned"] } });
  const resolvedComplaints = await Complaint.countDocuments({ status: { $in: ["Resolved"] } });
  const rejectedComplaints = await Complaint.countDocuments({ status: "Rejected" });
  const escalatedComplaints = await Complaint.countDocuments({ escalated: true });

  const [resolution] = await Complaint.aggregate([
    { $match: { status: { $in: ["Resolved"] }, resolvedAt: { $type: "date" } } },
    { $group: { _id: null, durationMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } } } },
  ]);
  const avgResolutionHours = Number(((resolution?.durationMs ?? 0) / 3600000).toFixed(1));

  const departmentPerformance = await Complaint.aggregate([
    { $match: operational },
    {
      $group: {
        _id: "$department",
        total: { $sum: 1 },
        resolved: {
          $sum: {
            $cond: [{ $in: ["$status", ["Resolved"]] }, 1, 0],
          },
        },
        pending: {
          $sum: {
            $cond: [{ $eq: ["$status", "Assigned"] }, 1, 0],
          },
        },
        escalated: {
          $sum: {
            $cond: ["$escalated", 1, 0],
          },
        },
      },
    },
    { $sort: { total: -1 } },
  ]);

  res.status(200).json({
    summary: {
      totalComplaints,
      openComplaints,
      resolvedComplaints,
      rejectedComplaints,
      escalatedComplaints,
      avgResolutionHours,
      slaBreachRate: totalComplaints ? Number(((escalatedComplaints / totalComplaints) * 100).toFixed(1)) : 0,
    },
    departmentPerformance: departmentPerformance.map((row) => ({
      department: row._id || "General",
      total: row.total,
      resolved: row.resolved,
      pending: row.pending,
      escalated: row.escalated,
    })),
  });
});
