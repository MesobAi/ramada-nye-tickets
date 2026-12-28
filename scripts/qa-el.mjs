// Local visual QA helper: node scripts/qa-el.mjs <url> <selector> <outfile> [width] [height]
import { chromium } from "@playwright/test";

const [url, selector, out, width = "1440", height = "900"] = process.argv.slice(2);
const executablePath = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
await page.goto(url, { waitUntil: "networkidle" });
const el = page.locator(selector).first();
await el.scrollIntoViewIfNeeded();
await page.waitForTimeout(1200);
const imgs = await page.evaluate(() =>
  [...document.images].map((img) => ({
    src: img.getAttribute("src"),
    complete: img.complete,
    naturalWidth: img.naturalWidth,
  })),
);
await el.screenshot({ path: out });
console.log(JSON.stringify({ out, imgs }, null, 2));
await browser.close();
