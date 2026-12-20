import { test, expect } from "@playwright/test";

test("resident reports a road issue and rates the official resolution", async ({ browser }) => {
  const title = "Pothole near Pune station";
  const password = process.env.DEMO_TEST_PASSWORD;
  const citizen = await browser.newPage({
    permissions: ["geolocation"],
    geolocation: { latitude: 18.5204, longitude: 73.8567 },
    viewport: { width: 390, height: 844 },
  });
  const official = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  for (const page of [citizen, official]) {
    await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
    page.on("pageerror", (error) => console.error(error.message));
  }
  const capture = async (page, name) => {
    if (process.env.CAPTURE_DEMO)
      await page.screenshot({
        path: "doc/" + name + ".png",
        fullPage: name === "feedback",
        animations: "disabled",
      });
  };
  await citizen.goto("/", { waitUntil: "domcontentloaded" });
  await expect(citizen.getByRole("heading", { level: 1 })).toBeVisible();
  await capture(citizen, "home-mobile");
  await citizen.getByRole("link", { name: "Citizen login" }).click();
  await citizen.getByRole("link", { name: "Create account", exact: true }).click();
  const form = citizen.locator(".RegisterAccount");
  await form.getByLabel(/Full Name/).fill("Demo Resident");
  await form.locator("input[type=email]").fill(`journey-${Date.now()}@example.test`);
  await form.locator("input[type=tel]").fill("9000000010");
  for (const field of await form.locator("input[type=password]").all()) await field.fill(password);
  await form.getByText("Create Account").click();
  await citizen.waitForURL(/citizen-dashboard/);
  await expect(citizen.getByRole("heading", { name: "My reports" })).toBeVisible();
  await capture(citizen, "resident");
  await citizen.goto("/report");
  await citizen.getByPlaceholder(/Big pothole/).fill(title);
  await citizen.getByPlaceholder(/Provide more/).fill("Deep pothole in the left lane near the bus stop");
  await citizen.locator("#category-label").locator("..").locator("[aria-haspopup=listbox]").click();
  await citizen.getByRole("option", { name: "Potholes in Roads" }).click();
  await citizen.getByRole("checkbox").last().check();
  await citizen.getByLabel("Detect Pune location").click();
  await expect(citizen.getByText(/Coordinates:/)).toBeVisible();
  await citizen
    .getByText("Issue Context")
    .evaluate((element) => element.scrollIntoView({ block: "start" }));
  if (process.env.CAPTURE_DEMO)
    await expect(citizen.getByText("Pune location detected successfully.")).toHaveCount(0, {
      timeout: 8000,
    });
  await capture(citizen, "report");
  await citizen.getByText("Submit Complaint").click();
  await citizen.waitForURL(/citizen-dashboard/);

  await official.goto("/official-login");
  await official.locator("input[type=email]").fill("official1@example.test");
  await official.locator("input[type=password]").fill(password);
  await official.locator("button[type=submit]").click();
  await official.waitForURL(/official-dashboard/);
  await official.getByRole("button", { name: /Manual review/ }).click();
  await official.locator(".review-case").filter({ hasText: title }).getByRole("button", { name: "Assign to department" }).click();
  await expect(official.getByText("Review saved.")).toBeVisible();
  const row = official.locator(".MuiDataGrid-row").filter({ hasText: title });
  await expect(row).toContainText("Roads & Infrastructure");
  await capture(official, "operations");
  await row.click();
  await capture(official, "assignment");
  await official.getByRole("button", { name: "Mark as Solved" }).click();
  await official.getByRole("textbox", { name: "Resolution note" }).fill("The roads team repaired the pothole.");
  await official.getByRole("button", { name: "Submit Resolution" }).click();
  await expect(official.getByRole("dialog")).toHaveCount(0);
  await citizen.goto("/track-complaints");
  await citizen.getByText(/^Resolved \(/).click();

  await expect(citizen.getByText(title)).toBeVisible();
  await citizen.locator('label:has(input[value="5"])').click();
  await expect(citizen.getByText("Your Rating:")).toBeVisible();
  await citizen.reload();
  await citizen.getByText(/^Resolved \(/).click();
  await expect(citizen.getByText("Your Rating:")).toBeVisible();
  await citizen.getByText("Your Rating:").scrollIntoViewIfNeeded();
  await expect(citizen.getByText(/Handled By:/).locator("..")).toContainText("Demo official1");
  await capture(citizen, "feedback");
  await official.getByText("Logout", { exact: true }).first().click();
  await official.goto("/official-dashboard");
  await expect(official).toHaveURL(/official-login/);
  await citizen.close();
  await official.close();
});

test("a temporary outage can be retried and an expired session preserves draft text", async ({
  page,
}) => {
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.goto("/citizen-login");
  await page.locator("input[type=email]").fill("citizen1@example.test");
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/citizen-dashboard/);
  await page.route("**/complaints/mine?*", (route) => route.abort());
  await page.goto("/track-complaints");
  await expect(page.getByRole("alert")).toContainText("Reports may be outdated");
  await page.unroute("**/complaints/mine?*");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Damaged pavement")).toBeVisible();
  await page.goto("/report");
  const title = page.getByPlaceholder(/Big pothole/);
  await title.fill("Draft retained during recovery");
  await page.route("**/ai/classify-complaint", (route) =>
    route.fulfill({
      status: 401,
      json: { message: "Session expired" },
      headers: { "access-control-allow-origin": "http://127.0.0.1:5192" },
    }),
  );
  await page.getByRole("button", { name: "AI Suggest" }).click();
  await page.waitForURL(/citizen-login/);
  await page.locator("input[type=email]").fill("citizen1@example.test");
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/citizen-dashboard/);
  await page.goto("/report");
  await expect(title).toHaveValue("Draft retained during recovery");
});

test("location and optional service failures leave the form usable", async ({ page, context }) => {
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.route("**/ai/classify-complaint", (route) => route.abort("timedout"));
  await page.goto("/citizen-login");
  await page.locator("input[type=email]").fill("citizen2@example.test");
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/citizen-dashboard/);
  await page.goto("/report");
  const title = page.getByPlaceholder(/Big pothole/);
  await title.fill("Large pothole by bus stop");
  await page.getByPlaceholder(/Provide more/).fill("Deep hole in traffic lane");
  await page.getByRole("checkbox").last().check();
  await page.getByText("Submit Complaint").click();
  await expect(page.getByText(/Please detect and confirm/)).toBeVisible();
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 19, longitude: 72 });
  await page.getByLabel("Detect Pune location").click();
  await expect(page.getByText(/Location outside Pune/)).toBeVisible();
  await context.setGeolocation({ latitude: 18.5204, longitude: 73.8567 });
  await page.getByLabel("Detect Pune location").click();
  await expect(page.getByText(/Coordinates:/)).toBeVisible();
  await page.getByRole("button", { name: "AI Suggest" }).click();
  await expect(page.getByText(/Applied text-based fallback/)).toBeVisible();
  await page.locator("input[type=file]").setInputFiles("apps/web/public/logo.png");
  await page.getByText("Submit Complaint").click();
  await page.waitForURL(/citizen-dashboard/, { timeout: 10000 });
});
