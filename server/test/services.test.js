import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import { startSandbox, seedDemo } from "../scripts/sandbox.js";
import { services } from "@nagar/runtime/config/services.js";

async function freePort() {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function launch(script, port, env, children) {
  const child = spawn(process.execPath, [script], { env, windowsHide: true, stdio: "inherit" });
  const closed = once(child, "close");
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  };
  children.push(stop);
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && child.exitCode === null) {
    try {
      const response = await fetch("http://127.0.0.1:" + port + "/api/health");
      if (response.ok) return stop;
    } catch {
      // The listener starts after MongoDB connects.
    }
    await delay(100);
  }
  throw new Error("Could not start " + script);
}

test("gateway preserves review, assignment and notification access when AI stops", async t => {
  const db = await startSandbox("test");
  const children = [];
  t.after(async () => {
    await Promise.all(children.map(stop => stop()));
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(process.env.MONGODB_URI);
  const password = randomBytes(18).toString("hex");
  await seedDemo(db, password);
  const env = { ...process.env, GEMINI_ENABLED: "false", SERVICE_HOST: "127.0.0.1", GATEWAY_HOST: "127.0.0.1" };
  let stopAI;
  for (const name of Object.keys(services)) {
    const port = await freePort();
    env[name.toUpperCase() + "_PORT"] = String(port);
    env[name.toUpperCase() + "_URL"] = "http://127.0.0.1:" + port;
    const stop = await launch("../services/" + name + "/src/main.js", port, env, children);
    if (name === "ai") stopAI = stop;
  }
  env.PORT = String(await freePort());
  await launch("src/gateway.js", env.PORT, env, children);

  async function request(path, status, token, body, method = body ? "POST" : "GET") {
    const response = await fetch("http://127.0.0.1:" + env.PORT + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: "Bearer " + token }),
        ...(path === "complaints" && { "Idempotency-Key": "gateway-test-123" }),
      },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, path);
    return response.json();
  }

  const login = async role => (await request("auth/login", 200, null, {
    email: role + "1@example.test", password,
  })).token;
  const citizen = await login("citizen");
  const official = await login("official");
  const report = {
    title: "Broken road", description: "Pothole by the intersection", category: "Road",
    severity: "High", location: { coordinates: [73.8567, 18.5204] },
  };
  const { suggestion } = await request("ai/classify-complaint", 200, citizen, report);
  const submit = () => request("complaints", 201, citizen, { ...report, aiSuggestion: suggestion });
  const { complaint } = await submit();
  assert.equal((await submit()).complaint._id, complaint._id);
  await stopAI();
  await request("ai/classify-complaint", 503, citizen, report);
  await request("ai/review-queue", 403, citizen);
  const { entries } = await request("ai/review-queue?page=0", 200, official);
  assert.equal(entries[0]._id, complaint._id);
  await request("ai/review-queue/" + complaint._id + "/review", 200, official, {
    decision: "approve", department: "Roads & Infrastructure", severity: "High", version: 0,
  }, "PATCH");
  const inbox = await request("notifications/mine?unreadOnly=true", 200, citizen);
  assert.ok(inbox.notifications.some(item => item.complaintId === complaint._id));
});
