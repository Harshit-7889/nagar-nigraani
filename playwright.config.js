import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

process.env.DEMO_TEST_PASSWORD ||= randomBytes(12).toString("hex");
const productionTest = process.env.TEST_PRODUCTION === "1";
const baseURL = productionTest ? "https://localhost:5192" : "http://127.0.0.1:5192";
const api = "http://127.0.0.1:5193/api";
export default defineConfig({
  testDir: "./e2e",
  timeout: 120000,
  workers: 1,
  use: {
    actionTimeout: 20000,
    ignoreHTTPSErrors: productionTest,
    baseURL, serviceWorkers: "block",
    channel: process.platform === "win32" ? "chrome" : undefined,
    screenshot: "only-on-failure",
  },
  webServer: process.env.TEST_COMPOSE === "1" ? [] : [
    { command: "npm --prefix server run demo", url: api + "/health", timeout: 300000,
      env: { PORT: "5193", CORS_ORIGIN: baseURL, DEMO_TEST_PASSWORD: process.env.DEMO_TEST_PASSWORD } },
    { command: "npm run build -- --outDir ../../dist-e2e && npm run preview -- --outDir ../../dist-e2e --host 127.0.0.1 --port 5192 --strictPort", url: baseURL, timeout: 240000,
      env: { VITE_API_BASE_URL: api, VITE_CLOUDINARY_CLOUD_NAME: "", VITE_CLOUDINARY_UPLOAD_PRESET: "" } },
  ],
});
