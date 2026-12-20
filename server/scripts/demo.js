import dotenv from "dotenv";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { startSandbox, seedDemo } from "./sandbox.js";

const live = process.argv.includes("--gemini");
// Read local settings before sandbox setup replaces the database and auth secrets.
if (live) dotenv.config();
const key = live ? process.env.GEMINI_API_KEY?.trim() : "";
if (live && (!key || process.env.GEMINI_ENABLED !== "true")) {
  throw new Error("Set GEMINI_ENABLED=true and GEMINI_API_KEY in server/.env or use npm run demo.");
}
const db = await startSandbox("demo");
if (live) process.env.GEMINI_API_KEY = key;
else process.env.GEMINI_ENABLED = "false";
const password = process.env.DEMO_TEST_PASSWORD || randomBytes(12).toString("hex");
try {
  const { default: app } = await import("../src/app.js");
  const { connectDatabase } = await import("@nagar/runtime/config/db.js");
  const { env } = await import("@nagar/runtime/config/env.js");
  await connectDatabase();
  const users = await seedDemo(db, password);
  let stopWorker;
  if (live) {
    const { startWorker } = await import("@nagar/ai/triage/worker.js");
    stopWorker = startWorker();
    console.log("Gemini demo enabled. Use synthetic evidence only. Quota counters reset on shutdown.");
  }
  const server = app.listen(Number(env.port), "127.0.0.1", () => {
    console.log("Disposable demo API at http://127.0.0.1:" + env.port);
    console.log(users.map(user => user.email).join(", "));
    if (!process.env.DEMO_TEST_PASSWORD) console.log("Temporary demo password:", password);
  });
  async function stop() {
    server.close();
    await stopWorker?.();
    await mongoose.disconnect();
    await db.stop();
  }
  server.on("error", async error => {
    console.error("Demo listener failed:", error.code);
    process.exitCode = 1;
    await stop();
  });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} catch (error) {
  await mongoose.disconnect();
  await db.stop();
  throw error;
}
