import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync, unlinkSync } from "node:fs";
import assert from "node:assert/strict";
import { request } from "@playwright/test";
import mongoose from "mongoose";
import { startSandbox, seedDemo } from "../server/scripts/sandbox.js";

const root = process.cwd();
const production = process.argv.includes("--production");
process.chdir("server");
const db = await startSandbox("test");
process.chdir(root);
const password = randomBytes(16).toString("hex");
const file = ".docker-test-" + process.pid + ".local";
const env = {
  ...process.env, SERVER_ENV_FILE: file, WEB_PORT: "5192", GATEWAY_PORT: "5193",
  DEMO_TEST_PASSWORD: password, TEST_COMPOSE: "1",
};
const options = ["compose", "-p", "nagar-test-" + process.pid];
if (production) {
  options.push("-f", "compose.prod.yaml", "-f", "deployment/compose.test.yaml", "--env-file", file);
  Object.assign(env, {
    TEST_PRODUCTION: "1", DOMAIN: "localhost", GHCR_OWNER: "nagar-local",
    IMAGE_TAG: "test-" + process.pid, GEMINI_ENABLED: "false", GEMINI_API_KEY: "",
  });
}
function compose(...args) {
  execFileSync("docker", [...options, ...args], { env, stdio: "inherit" });
}
async function snapshot() {
  const records = {};
  for (const collection of await mongoose.connection.db.collections()) {
    records[collection.collectionName] = await collection.find().sort({ _id: 1 }).toArray();
  }
  return JSON.stringify(records);
}
async function verifyEdge() {
  const client = await request.newContext({
    baseURL: "https://localhost:5192",
    ignoreHTTPSErrors: true,
  });
  try {
    const redirect = await client.get("http://localhost:5194/", { maxRedirects: 0 });
    assert.equal(redirect.status(), 308);
    assert.ok(redirect.headers().location.startsWith("https://localhost"));
    const health = await client.get("/api/health");
    assert.equal((await health.json()).status, "ok");
    assert.equal(health.headers()["x-content-type-options"], "nosniff");
    for (let attempt = 0; attempt < 25; attempt++) {
      const response = await client.post("/api/auth/login", { data: {} });
      if (response.status() === 429) {
        console.log("HTTPS redirect, API health, response headers and login throttling passed");
        return;
      }
      assert.equal(response.status(), 400);
    }
    assert.fail("Login throttling did not engage");
  } finally {
    await client.dispose();
  }
}
try {
  await mongoose.connect(env.MONGODB_URI);
  await seedDemo(db, password);
  writeFileSync(file, "MONGODB_URI=" + env.MONGODB_URI + "\nJWT_SECRET=" + env.JWT_SECRET + "\nGEMINI_ENABLED=false\n");
  try {
    compose("up", "-d", "--wait", "--wait-timeout", "90", "--build");
    compose("stats", "--no-stream");
    execFileSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], { env, stdio: "inherit" });
    const before = await snapshot();
    compose("up", "-d", "--no-build", "--force-recreate", "--wait", "--wait-timeout", "90");
    assert.ok(before === await snapshot(), "Stored documents changed across recreation");
    console.log("All stored documents match after recreation");
    if (production) await verifyEdge();
  } catch (error) {
    compose("ps", "-a");
    compose("logs", "--tail", "5");
    throw error;
  } finally {
    compose("down", "--volumes");
  }
} finally {
  await mongoose.disconnect();
  await db.stop();
  try { unlinkSync(file); } catch (error) { if (error.code !== "ENOENT") throw error; }
}
