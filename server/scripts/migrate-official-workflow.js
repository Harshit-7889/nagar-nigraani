import "dotenv/config";
import mongoose from "mongoose";
import { DEPARTMENTS } from "@nagar/contracts/rules";

const [email, mode] = process.argv.slice(2);
if (!email || (mode && mode !== "--apply")) {
  throw new Error("Usage: node scripts/migrate-official-workflow.js <official-email> [--apply]");
}
const legacyDepartments = new Map([
  ["Roads", DEPARTMENTS[0]],
  ["Traffic", DEPARTMENTS[0]],
  ["Electrical", DEPARTMENTS[0]],
  ["Water", DEPARTMENTS[1]],
  ["Sanitation", DEPARTMENTS[2]],
  ...DEPARTMENTS.map(name => [name, name]),
]);

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
try {
  const users = mongoose.connection.collection("users");
  const complaints = mongoose.connection.collection("complaints");
  const staffRoles = ["admin", "official"];
  const staff = await users.find({ role: { $in: staffRoles } },
    { projection: { email: 1, role: 1, isActive: 1 } }).toArray();
  const official = staff.find(user => user.email === email && user.isActive === true);
  if (!official) throw new Error("The chosen account must be active staff");

  const writes = [];
  for await (const complaint of complaints.find({}, {
    projection: { status: 1, department: 1, triageState: 1, reviewVersion: 1, previousWorkflow: 1 },
  })) {
    const original = {
      status: complaint.status ?? null,
      department: complaint.department ?? null,
      triageState: complaint.triageState ?? null,
    };
    const department = legacyDepartments.get(complaint.department) || null;
    let status = complaint.status;
    if (status === "Closed") status = "Resolved";
    if (status === "InProgress") status = "Assigned";
    if (status === "Open" || (status === "Assigned" && !department)) status = "Pending Review";
    if (!["Pending Review", "Assigned", "Resolved", "Rejected"].includes(status)) {
      throw new Error("Unexpected complaint status: " + status);
    }
    const triageState = status === "Pending Review"
      ? (["clarify", "queued"].includes(complaint.triageState) ? complaint.triageState : "review")
      : (status === "Rejected" ? "rejected" : "released");
    const newDepartment = status === "Pending Review" ? null : department;
    if (status === complaint.status && newDepartment === complaint.department &&
        triageState === complaint.triageState && Number.isInteger(complaint.reviewVersion)) continue;
    writes.push({ updateOne: {
      filter: { _id: complaint._id, ...original },
      update: { $set: { status, department: newDepartment, triageState,
        reviewVersion: complaint.reviewVersion ?? 0,
        previousWorkflow: complaint.previousWorkflow ?? original } },
    } });
  }

  const events = mongoose.connection.collection("complaintevents");
  const before = { complaints: await complaints.countDocuments(), historyEvents: await events.countDocuments() };
  console.log({ official: official.email, retiredStaff: staff.length - 1, complaintsToMigrate: writes.length, ...before });
  if (mode === "--apply") {
    if (writes.length) {
      const result = await complaints.bulkWrite(writes);
      if (result.matchedCount !== writes.length) throw new Error("Complaints changed during migration. Run again.");
    }
    for (const user of staff.filter(user => !user._id.equals(official._id))) {
      await users.updateOne({ _id: user._id, role: user.role },
        { $set: { role: "citizen", isActive: false, formerStaffRole: user.role } });
    }
    if (official.role !== "official") {
      await users.updateOne({ _id: official._id, role: official.role },
        { $set: { role: "official", formerStaffRole: official.role } });
    }
    await users.createIndex({ role: 1, isActive: 1 }, {
      unique: true,
      partialFilterExpression: { role: "official", isActive: true },
      name: "one_active_official",
    });
    console.log({
      activeOfficials: await users.countDocuments({ role: "official", isActive: true }),
      adminAccounts: await users.countDocuments({ role: "admin" }),
      complaints: await complaints.countDocuments(),
      statusCounts: await complaints.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
      historyEvents: await events.countDocuments(),
    });
  }
} finally {
  await mongoose.disconnect();
}
