import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { once } from "node:events";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { startSandbox, seedDemo } from "../scripts/sandbox.js";
import { User } from "@nagar/runtime/users/User.js";
import { Complaint } from "@nagar/runtime/complaints/Complaint.js";
import { ComplaintEvent } from "@nagar/complaints/complaints/ComplaintEvent.js";
import { PointsLedger } from "@nagar/runtime/rewards/PointsLedger.js";
import { AIAssessment } from "@nagar/complaints/reviews/AIAssessment.js";

let db, server, base;
before(async () => {
  db = await startSandbox("test");
  const { default: app } = await import("../src/app.js");
  const { connectDatabase } = await import("@nagar/runtime/config/db.js");
  await connectDatabase();
  await Promise.all([User.init(), Complaint.init()]);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api";
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await db?.stop();
});

async function request(path, status, body, token, key) {
  const response = await fetch(base + path, {
    method: /\/(review|status)$/.test(path) ? "PATCH" : body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(key && { "Idempotency-Key": key }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(response.status, status, path + ": " + result.message);
  if (status >= 400) assert.ok(result.message);
  return result;
}

test("missing settings fail before connection", async () => {
  const { validateConfig, env } = await import("@nagar/runtime/config/env.js");
  assert.throws(() => validateConfig({ ...env, jwtSecret: " " }), /JWT_SECRET/);
  assert.throws(() => validateConfig({ ...env, mongoUri: "" }), /MONGODB_URI/);
  assert.throws(() => validateConfig({ ...env, port: 65536 }), /PORT/);
});

for (const [path, status, body] of [
  ["/health", 200],
  ["/complaints/mine", 401],
  ["/auth/register", 400, {}],
  ["/auth/login", 400, {}],
  ["/unknown", 404],
]) {
  test(path + " returns " + status, async () => {
    const result = await request(path, status, body);
    if (path === "/health") assert.equal(result.status, "ok");
  });
}

test("registration, login, role restrictions and deactivation", async () => {
  const credentials = { email: "resident@example.test", password: "Local-test-123" };
  const form = { ...credentials, name: "Resident", mobile: "9000000009", role: "admin" };
  const created = await request("/auth/register", 201, form);
  assert.equal(created.user.role, "citizen");
  const stored = await User.findById(created.user.id);
  assert.ok(await bcrypt.compare(credentials.password, stored.passwordHash));
  await request("/auth/register", 409, form);
  await request("/auth/login", 401, { ...credentials, password: "wrong" });
  const login = await request("/auth/login", 200, credentials);
  const profile = await request("/auth/me", 200, undefined, login.token);
  assert.equal(profile.user.email, credentials.email);
  for (const { user } of [created, login, profile]) {
    assert.equal(user.passwordHash, undefined);
    assert.equal(user.password, undefined);
  }
  await request("/complaints", 403, undefined, login.token);
  await User.updateOne({ _id: stored._id }, { isActive: false });
  await request("/auth/me", 401, undefined, login.token);
  await request("/auth/login", 401, credentials);
});

test("demo seed is repeatable and both dashboard APIs can read persisted reports", async () => {
  const password = "Demo-test-123";
  const accounts = await seedDemo(db, password);
  await seedDemo(db, password);
  assert.equal(await User.countDocuments({ email: /^(citizen|official|admin)\d@/ }), 3);
  assert.equal(await Complaint.countDocuments(), 2);
  assert.equal(await Complaint.countDocuments({ dueAt: { $lt: new Date() } }), 1);
  await mongoose.disconnect();
  await mongoose.connect(process.env.MONGODB_URI);
  for (const [index, path, count] of [
    [0, "/complaints/mine", 1],
    [2, "/complaints", 2],
  ]) {
    const { token } = await request("/auth/login", 200, { email: accounts[index].email, password });
    const { complaints } = await request(path, 200, undefined, token);
    assert.equal(complaints.length, count);
    assert.ok(complaints.some((item) => item.status === "Assigned"));
  }
});

const report = {
  title: "Pothole on Pune road",
  description: "Near the bus stand",
  category: "Road",
  severity: "High",
  location: { coordinates: [73.8567, 18.5204] },
};

async function register(label) {
  return request("/auth/register", 201, {
    name: label,
    email: label + "@example.test",
    mobile: "9000000033",
    password: "Sample-pass-1",
  });
}

test("malformed inputs fail without creating a complaint", async () => {
  const { token, user } = await register("validation");
  await request("/auth/login", 400, { email: {}, password: "x" });
  await request("/auth/register", 400, {
    email: "a@b.test",
    name: "X",
    password: "short",
    mobile: "invalid",
  });
  for (const invalid of [
    { title: " " },
    { description: [] },
    { category: "Unknown" },
    { severity: "Huge" },
    { location: { coordinates: ["", ""] } },
    { location: { coordinates: [0, 0] } },
    { mediaUrls: ["invalid"] },
    { aiSuggestion: { assessmentToken: "invalid" } },
  ]) {
    await request("/complaints", 400, { ...report, ...invalid }, token);
  }
  await request("/complaints/bad/events", 400, undefined, token);
  await request("/complaints/mine?page=-1", 400, undefined, token);
  assert.equal(await Complaint.countDocuments({ createdBy: user.id }), 0);
});

test("interrupted writes resume once, including the assessment and points", async (t) => {
  const { token, user } = await register("retry");
  await request(
    "/ai/classify-complaint",
    400,
    { ...report, imageUrl: "https://example.org/image" },
    token,
  );
  await request("/ai/classify-complaint", 400, { ...report, imageData: "abcd" }, token);
  const { suggestion } = await request("/ai/classify-complaint", 200, report, token);
  await request("/auth/me", 401, undefined, suggestion.assessmentToken);
  const payload = { ...report, aiSuggestion: { ...suggestion, confidence: 99 } };
  const send = (status) => request("/complaints", status, payload, token, "same-report");
  const fail = t.mock.method(ComplaintEvent, "updateOne", () => {
    throw new Error("internal detail");
  });
  const error = await send(500);
  assert.doesNotMatch(error.message, /internal detail/);
  fail.mock.restore();
  const { complaint } = await send(201);
  await send(201);
  assert.equal(complaint.triageState, "review");
  assert.equal(complaint.department, null);
  assert.equal(complaint.slaHours, 24);
  assert.equal(complaint.aiSuggestion.confidence, suggestion.confidence);
  assert.equal(await Complaint.countDocuments({ createdBy: user.id }), 1);
  const filter = { complaintId: complaint._id };
  assert.equal(await ComplaintEvent.countDocuments(filter), 2);
  assert.equal(await AIAssessment.countDocuments(filter), 1);
  assert.equal(await PointsLedger.countDocuments(filter), 1);
  assert.equal((await User.findById(user.id)).points, (await PointsLedger.findOne(filter)).points);
  const other = await register("other");
  await request("/complaints", 400, payload, other.token);
  await request("/complaints", 409, { ...report, title: "Different" }, token, "same-report");
});

test("history pages have stable order and distinct records", async () => {
  const { user, token } = await register("pages");
  await Complaint.insertMany(
    Array.from({ length: 21 }, (_, i) => ({
      ...report,
      title: "Road " + i,
      createdBy: user.id,
      dueAt: new Date(Date.now() + 86400000),
    })),
  );
  const first = await request("/complaints/mine", 200, undefined, token);
  const last = await request("/complaints/mine?page=2", 200, undefined, token);
  const plan = await Complaint.find({ createdBy: user.id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .explain("executionStats");
  assert.equal(plan.executionStats.nReturned, 20);
  assert.ok(plan.executionStats.totalDocsExamined <= 20);
  assert.equal(first.hasMore, true);
  assert.equal(last.hasMore, false);
  assert.equal(new Set([...first.complaints, ...last.complaints].map((c) => c._id)).size, 21);
});

test("official clarification, correction and release block unauthorized or stale decisions", async () => {
  const { token } = await register("triage");
  const login = async (role) =>
    (await request("/auth/login", 200, { email: role + "1@example.test", password: "Demo-test-123" }))
      .token;
  const official = await login("official");
  const { complaint: c } = await request("/complaints", 201, report, token);
  const path = "/ai/review-queue/" + c._id + "/review";
  const status = "/complaints/" + c._id + "/status";
  const resolution = { status: "Resolved", note: "Field team completed work" };
  await request(status, 409, resolution, official);
  await request(path, 403, { decision: "approve" }, token);
  await request(path, 400, { decision: "reject", version: 0 }, official);
  await request(path, 200, { decision: "clarify", version: 0, reviewNote: "Which lane?" }, official);
  await request("/complaints/" + c._id + "/comments", 201, { comment: "Left lane" }, token);
  const result = await request(
    path,
    200,
    { decision: "approve", department: "Water & Drainage", severity: "Medium", version: 2 },
    official,
  );
  assert.equal(result.complaint.department, "Water & Drainage");
  assert.equal(result.complaint.slaHours, 48);
  await request(path, 409, { decision: "reject", version: 2, reviewNote: "Stale" }, official);
  assert.equal(result.complaint.status, "Assigned");
  await request(status, 200, resolution, official);
  const { complaint: rated } = await request("/complaints/" + c._id + "/rating", 200, { rating: 5 }, token);
  assert.equal(rated.status, "Resolved");
});

test("worker analyzes stored photo and holds a reused image", async (t) => {
  const { token } = await register("vision");
  const { default: sharp } = await import("sharp");
  const { processNext } = await import("@nagar/ai/triage/worker.js");
  const photo = (
    await sharp({ create: { width: 24, height: 24, channels: 3, background: "red" } })
      .jpeg()
      .toBuffer()
  ).toString("base64");
  for (const [key, value] of Object.entries({
    GEMINI_ENABLED: "true",
    GEMINI_API_KEY: "mock",
    AUTO_ROUTE: "true",
  })) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  const submit = async () =>
    (await request("/complaints", 201, { ...report, photo, allowAI: true }, token)).complaint;
  const c = await submit();
  assert.equal(c.triageState, "queued");
  const stored = await request("/complaints/" + c._id + "/evidence", 200, undefined, token);
  const originalFetch = globalThis.fetch;
  let payload;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) {
      return originalFetch(url, options);
    }
    payload = JSON.parse(options.body);
    const prediction = {
      issueDetected: true, categoryFromImage: "Road", severityFromImage: 82,
      textImageConsistency: 95, evidenceQuality: 90, manipulationRisk: 5,
      rationaleShort: "Large pothole obstructs a traffic lane.",
    };
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(prediction) }] } }] });
  });
  await processNext();
  const [prompt, image] = payload.contents[0].parts;
  assert.equal(image.inline_data.data, stored.photo);
  assert.ok(prompt.text.includes(c.zone));
  assert.ok(prompt.text.includes(report.title));
  const released = await Complaint.findById(c._id);
  assert.equal(released.status, "Pending Review");
  assert.equal(released.department, null);
  assert.equal(released.analysis.aiSource, "gemini-vision");

  // A worker finishing after the official assigned a report must leave that decision intact.
  await Complaint.updateOne({ _id: c._id }, { triageState: "queued", nextAttempt: new Date() });
  const login = await request("/auth/login", 200, {
    email: "official1@example.test", password: "Demo-test-123",
  });
  await processNext(async () => {
    await request("/ai/review-queue/" + c._id + "/review", 200, {
      decision: "approve", department: "Roads & Infrastructure", version: 0, severity: "Medium",
    }, login.token);
    return { aiSource: "vision-unavailable" };
  });
  const assigned = await Complaint.findById(c._id);
  assert.equal(assigned.status, "Assigned");
  assert.equal(assigned.triageState, "released");
  assert.equal(assigned.severity, "Medium");
  const second = await submit();
  await processNext(() => assert.fail("duplicate should not consume Gemini quota"));
  assert.equal((await Complaint.findById(second._id)).triageState, "review");
});

test("vision outage puts the stored photo in official review after a single attempt", async t => {
  const { token } = await register("outage");
  const { default: sharp } = await import("sharp");
  const { processNext } = await import("@nagar/ai/triage/worker.js");
  const photo = (await sharp({ create: { width: 30, height: 24, channels: 3, background: "blue" } })
    .jpeg().toBuffer()).toString("base64");
  for (const [key, value] of Object.entries({ GEMINI_ENABLED: "true", GEMINI_API_KEY: "mock" })) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  const { complaint } = await request("/complaints", 201, { ...report, photo, allowAI: true }, token);
  await processNext(async () => ({aiSource:"vision-unavailable", confidence:0.32}));
  const {token:official} = await request("/auth/login",200,{email:"official1@example.test",password:"Demo-test-123"});
  const {entries} = await request("/ai/review-queue",200,undefined,official);
  const entry = entries.find(item => item._id === complaint._id);
  assert.equal(entry.attempts, 1);
  assert.equal(entry.triageState, "review");
  assert.equal(entry.analysis.aiSource, "vision-unavailable");
  assert.ok(entry.evidence);
});

test("standalone triage worker consumes a queued item without API credentials", async (t) => {
  const { token } = await register("standalone-worker");
  const { default: sharp } = await import("sharp");
  const photo = (await sharp({ create: { width: 32, height: 32, channels: 3, background: "green" } })
    .jpeg().toBuffer()).toString("base64");
  const previousSetting = process.env.GEMINI_ENABLED;
  process.env.GEMINI_ENABLED = "true";
  t.after(() => {
    if (previousSetting === undefined) delete process.env.GEMINI_ENABLED;
    else process.env.GEMINI_ENABLED = previousSetting;
  });
  const { complaint } = await request("/complaints", 201, { ...report, photo, allowAI: true }, token);
  assert.equal(complaint.triageState, "queued");

  const worker = spawn(process.execPath, ["src/triageWorker.js"], {
    env: { ...process.env, JWT_SECRET: "", GEMINI_API_KEY: "", GEMINI_ENABLED: "false" },
    stdio: "ignore",
    windowsHide: true,
  });
  const closed = once(worker, "close");
  t.after(async () => {
    if (worker.exitCode === null && worker.signalCode === null) worker.kill();
    await closed;
  });

  const deadline = Date.now() + 8000;
  let record;
  do {
    record = await Complaint.findById(complaint._id).lean();
    if (record.triageState === "review" || worker.exitCode !== null) break;
    await delay(50);
  } while (Date.now() < deadline);

  assert.equal(record.triageState, "review");
  assert.equal(record.attempts, 1);
  assert.equal(record.status, "Pending Review");
  assert.equal(record.department, null);
  assert.deepEqual(record.analysis.reasons, ["analysis_unavailable"]);
});
