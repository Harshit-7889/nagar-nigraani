import { Complaint } from "@nagar/runtime/complaints/Complaint.js";

export function insertOnce(data) {
  const { createdBy, requestId } = data;
  return requestId
    ? Complaint.findOneAndUpdate({ createdBy, requestId },
        { $setOnInsert: data }, { upsert: true, new: true, runValidators: true })
    : Complaint.create(data);
}

export function listWorkQueue(query) {
  return Complaint.find(query)
    .sort({ createdAt: -1 })
    .populate("createdBy", "name role")
    .populate("assignedTo", "name role")
    .populate("resolvedBy", "name role")
    .populate("rejectedBy", "name role");
}

export function listResidentReports(createdBy, page, limit) {
  return Complaint.find({ createdBy })
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit + 1)
    .populate("assignedTo", "name").populate("resolvedBy", "name").populate("rejectedBy", "name");
}
