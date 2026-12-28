// Local visual QA helper: node scripts/qa-shot.mjs <url> <outfile> [width] [height] [fullPage]
import { chromium } from "@playwright/test";

const [url, out, width = "1440", height = "900", fullPage = "1"] = process.argv.slice(2);

const executablePath =
  process.env.QA_CHROME_PATH ||
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({
  viewport: { width: Number(width), height: Number(height) },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(err.message));
await page.goto(url, { waitUntil: "networkidle" });
if (fullPage === "1") {
  // Walk the page so lazy-loaded images and animations settle before capture.
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}
await page.waitForTimeout(1000);
await page.screenshot({ path: out, fullPage: fullPage === "1" });
console.log(JSON.stringify({ out, errors }, null, 2));
await browser.close();
