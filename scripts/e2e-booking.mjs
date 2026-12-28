// End-to-end booking submission test against the local Supabase stack.
// Usage: node scripts/e2e-booking.mjs [baseUrl]
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";

const baseUrl = process.argv[2] ?? "http://localhost:3100";
const shotsDir = process.env.QA_SHOTS_DIR ?? "/tmp";
const executablePath = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK6nWQAAAABJRU5ErkJggg==",
  "base64",
);

const browser = await chromium.launch({ executablePath });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));

const step = async (name, fn) => {
  process.stdout.write(`• ${name}… `);
  await fn();
  console.log("ok");
};

await step("open landing page", async () => {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
});

await step("anchor navigation shows the booking heading", async () => {
  await page.locator('a[href="#booking"]').first().click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${shotsDir}/booking-anchor.png` });
});

await step("step 1: select VIP and quantity 2", async () => {
  const vip = page.getByRole("radio", { name: /VIP/ });
  await vip.click();
  await page.getByRole("button", { name: "Increase ticket quantity" }).click();
  await page.waitForTimeout(200);
  const summary = await page.locator('aside[aria-label="Reservation summary"]').innerText();
  if (!/VIP/.test(summary) || !/12,000 ETB/.test(summary)) {
    throw new Error(`Unexpected summary: ${summary}`);
  }
  await page.screenshot({ path: `${shotsDir}/booking-step1.png` });
});

await step("step 2: validation then customer details", async () => {
  await page.getByRole("button", { name: /Continue to Details/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Continue to Payment/ }).click();
  await page.waitForTimeout(200);
  const errorText = await page.locator('[role="alert"]').first().innerText();
  if (!/full name/i.test(errorText)) throw new Error(`Expected name error, got: ${errorText}`);
  await page.getByLabel(/Full name/).fill("Selam Bekele");
  await page.getByLabel(/Phone number/).fill("0912 345 678");
  await page.getByLabel(/Email address/).fill("selam@example.com");
  await page.getByRole("button", { name: /Continue to Payment/ }).click();
  await page.waitForTimeout(300);
});

const txn = `TEST-${Date.now()}`;
await step("step 3: choose Telebirr, upload receipt, submit", async () => {
  await page.getByRole("radio", { name: /Telebirr/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shotsDir}/booking-step3.png` });
  const instructions = await page.locator("#booking").innerText();
  if (!instructions.includes("0996423456")) throw new Error("Telebirr number not shown");
  await page.getByLabel(/Transaction reference/).fill(txn);
  await page.locator("#receipt").setInputFiles({
    name: "receipt.png",
    mimeType: "image/png",
    buffer: PNG_1X1,
  });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /Submit for Verification/ }).click();
  await page.waitForURL(/\/booking\/[A-Za-z0-9_-]{20,}/, { timeout: 30000 });
});

const url = page.url();
writeFileSync(`${shotsDir}/booking-result.txt`, `${url}\n${txn}\n`);
await page.waitForTimeout(1500);
await page.screenshot({ path: `${shotsDir}/booking-result.png` });

console.log(JSON.stringify({ url, txn, consoleErrors }, null, 2));
await browser.close();
if (consoleErrors.length > 0) process.exitCode = 2;
