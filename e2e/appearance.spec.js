import { test, expect } from "@playwright/test";

test("appearance persists, follows the device on request and preserves form input", async ({ page }) => {
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  const theme = page.locator("html");
  await expect(theme).toHaveAttribute("data-theme", "light");
  await expect(page.locator("circle.day-only")).toBeVisible();
  await expect(page.locator(".moon")).toBeHidden();
  await expect(theme).toHaveCSS("color-scheme", /^(light only|only light)$/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.reload();
  await expect(theme).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".rickshaw")).toHaveCSS("animation-name", "none");
  await page.evaluate(() => globalThis.document.fonts.ready);
  if (process.env.CAPTURE_DEMO) await page.screenshot({ path: "doc/dusk.png" });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Appearance options" }).click();
  await page.getByRole("menuitemradio", { name: "Use device setting" }).click();
  await expect(theme).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(theme).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/official-login");
  const email = page.locator("input[type=email]");
  await email.fill("official1@example.test");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(email).toHaveValue("official1@example.test");
  await page.reload();
  await expect(theme).toHaveAttribute("data-theme", "light");
  await email.fill("official1@example.test");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.locator("input[type=password]").fill(process.env.DEMO_TEST_PASSWORD);
  await page.locator("button[type=submit]").click();
  await expect(page.getByText("Damaged pavement").first()).toBeVisible();
  if (process.env.CAPTURE_DEMO) await page.screenshot({ path: "doc/dusk-operations.png" });
});

test("Daylight retains its colors under Chromium automatic darkening", async ({ page }) => {
  await page.route(/^https:\/\/(?!localhost:5192\/)/, (route) => route.abort());
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(".topbar").waitFor();
  await page.evaluate(() => globalThis.document.fonts.ready);
  const capture = () => page.screenshot({ animations: "disabled", clip: { x: 0, y: 0, width: 40, height: 580 } });
  await expect(page.locator(".topbar")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const daylight = await capture();
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setAutoDarkModeOverride", { enabled: true });
  await page.reload();
  await page.locator(".topbar").waitFor();
  await page.evaluate(() => globalThis.document.fonts.ready);
  expect((await capture()).equals(daylight)).toBe(true);
});
