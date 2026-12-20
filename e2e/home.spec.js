import { test, expect } from "@playwright/test";

test("public navigation and category selection carry through sign-in", async ({ page }) => {
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("A better Pune", { exact: false })).toBeVisible();
  await page.evaluate(() => globalThis.document.fonts.ready);
  if (process.env.CAPTURE_DEMO) await page.screenshot({ path: "doc/landing.png", animations: "disabled" });
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "FAQ" }).click();
  await page.getByText("Do I need a photo?").click();
  await expect(page.getByText(/You can submit a text/)).toBeVisible();
  await page.getByRole("button", { name: "Water", exact: true }).click();
  await page.locator("#category-info a").click();
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.locator("input[type=email]").fill("citizen1@example.test");
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.locator("button[type=submit]").click();
  await expect(page.locator("[aria-haspopup=listbox]")).toHaveText("Water Logging");
});
test("official queue supports mobile search, filters and review tools", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.goto("/official-login");
  await page.locator("input[type=email]").fill("official1@example.test");
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/official-dashboard/);
  await expect(page.getByText("Damaged pavement")).toBeVisible();
  expect(
    await page.evaluate(() => globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth),
  ).toBeTruthy();
  await page.getByLabel("Search reports").fill("pavement");
  await expect(page.locator(".mobile-queue button")).toHaveCount(1);
  await page.getByLabel("Filter by department").selectOption("Water & Drainage");
  await expect(page.getByText(/No reports match/)).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByText("Department performance").click();
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByText("Report map", { exact: true }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await page.locator(".mobile-queue").getByText("Damaged pavement").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
