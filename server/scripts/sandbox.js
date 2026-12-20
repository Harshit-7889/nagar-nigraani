import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "@nagar/runtime/users/User.js";
import { Complaint } from "@nagar/runtime/complaints/Complaint.js";

// Create a new local database before importing any module that reads dotenv.
export async function startSandbox(mode, bridge) {
  if (!["test", "demo"].includes(mode) || process.env.NODE_ENV === "production") {
    throw new Error("Only local test and demo runs are supported");
  }
  const db = await MongoMemoryServer.create({
    instance: { ip: bridge ? "127.0.0.1," + bridge : "127.0.0.1" },
    binary: { downloadDir: resolve("node_modules/.cache/mongodb") },
  });
  Object.assign(process.env, {
    NODE_ENV: mode,
    MONGODB_URI: db.getUri("nagar_" + mode),
    JWT_SECRET: randomBytes(32).toString("hex"),
    JWT_EXPIRES_IN: "1h",
    GEMINI_API_KEY: "",
  });
  return db;
}

export async function seedDemo(db, password) {
  const { name, host, port } = mongoose.connection;
  if (!["nagar_demo", "nagar_test"].includes(name) ||
      host !== "127.0.0.1" || port !== db.instanceInfo.port) {
    throw new Error("Refusing to seed outside the disposable MongoDB instance");
  }
  const users = [];
  for (const [index, role] of ["citizen", "citizen", "official"].entries()) {
    const label = role + (index % 2 + 1);
    const email = label + "@example.test";
    users.push(await User.findOneAndUpdate({ email }, {
      $setOnInsert: {
        name: "Demo " + label, email, mobile: "900000000" + index, role,
        passwordHash: await bcrypt.hash(password, 10),
      },
    }, { upsert: true, new: true, runValidators: true }));
  }

  for (const [index, title] of ["Damaged pavement", "Overdue road repair"].entries()) {
    const createdBy = users[index]._id;
    await Complaint.updateOne({ title, createdBy }, {
      $setOnInsert: {
        createdBy, title, description: "Sample Pune road maintenance request",
        category: "Road", department: "Roads & Infrastructure",
        location: { type: "Point", coordinates: [73.8567, 18.5204], address: "Pune" },
        status: "Assigned",
        assignedTo: null,
        dueAt: new Date(Date.now() + (index === 0 ? 24 : -1) * 3600000),
      },
    }, { upsert: true, runValidators: true });
  }
  return users;
}
