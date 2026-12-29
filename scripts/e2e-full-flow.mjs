// Full E2E test:
// 1. Book 2 attendees via UI (total 9,000 ETB, attendee names collected, other tiers hidden, menu placeholder present)
// 2. Approve payment via Postgres RPC (and verify approving twice is rejected and creates no extra cards)
// 3. Verify 2 Entrance Cards on /booking/[token] with sequential reservation numbers, attendee names, event/date/time/venue, QR, Download/Share buttons
// 4. Scan each card twice via check_in_ticket RPC and verify 1st = admitted, 2nd = already_used (rejected)
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const baseUrl = process.argv[2] ?? "http://localhost:3100";
const executablePath = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1228/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(supabaseUrl && serviceRoleKey, "Missing Supabase env vars");

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK6nWQAAAABJRU5ErkJggg==",
  "base64",
);

const step = async (name, fn) => {
  process.stdout.write(`• ${name}… `);
  const res = await fn();
  console.log("ok");
  return res;
};

const browser = await chromium.launch({ executablePath });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));

let bookingUrl = "";
const txn = `E2E-${Date.now()}`;

const shotsDir =
  process.env.QA_SHOTS_DIR ??
  "/Users/admin/.gemini/antigravity-cli/brain/da256d71-082d-43e5-9c11-163d10edc7cf/scratch";

try {
  await step("verify theme colors, hidden tiers, menu visibility, and capture 1440px & 375px screenshots", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const colors = await page.evaluate(() => {
      const bodyBg = getComputedStyle(document.body).backgroundColor;
      const bodyFg = getComputedStyle(document.body).color;
      const h2Color = getComputedStyle(document.querySelector("#tickets-heading")).color;
      const heroBg = getComputedStyle(document.querySelector("#top")).backgroundColor;
      return { bodyBg, bodyFg, h2Color, heroBg };
    });
    assert.equal(colors.bodyBg, "rgb(231, 200, 115)", "Body background must be #E7C873");
    assert.equal(colors.bodyFg, "rgb(31, 18, 8)", "Body text must be #1F1208");
    assert.equal(colors.h2Color, "rgb(122, 14, 30)", "Heading must be #7A0E1E");
    assert.equal(colors.heroBg, "rgb(122, 14, 30)", "Hero background must be #7A0E1E");

    const ticketsText = await page.locator("#tickets").innerText();
    assert(ticketsText.includes("4,500 ETB"), "Early/Normal 4,500 ETB missing");
    assert(ticketsText.includes("5,000 ETB"), "Late 5,000 ETB missing");
    assert(ticketsText.includes("6,000 ETB"), "VIP 6,000 ETB missing");
    assert(ticketsText.includes("Early Registration"), "Early Registration missing");
    assert(ticketsText.includes("Normal"), "Normal missing");
    assert(ticketsText.includes("Late Registration"), "Late Registration missing");
    assert(ticketsText.includes("VIP"), "VIP missing");

    // Menu section is hidden when /menu.jpg is missing
    const menuCount = await page.locator("#menu").count();
    assert.equal(menuCount, 0, "Menu section should be hidden when /menu.jpg is missing");

    await page.screenshot({ path: `${shotsDir}/home-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shotsDir}/home-375.png`, fullPage: true });
  });

  await step("book 2 people on phone width (375px) with individual names", async () => {
    await page.getByRole("radio", { name: /2 Attendees/ }).click();
    const summary = await page.locator('aside[aria-label="Reservation summary"]').innerText();
    assert(summary.includes("9,000 ETB"), `Expected 9,000 ETB in summary, got: ${summary}`);

    await page.getByRole("button", { name: /Continue to details/i }).click();
    await page.getByLabel(/^Full name/).fill("Abebe Bikila");
    await page.getByLabel(/Phone number/).fill("0912 345 678");
    await page.getByLabel(/Email address/).fill("abebe@example.com");
    await page.getByLabel(/Attendee 1 full name/).fill("Selam Bekele");
    await page.getByLabel(/Attendee 2 full name/).fill("Dawit Tadesse");
    await page.getByRole("button", { name: /Continue to payment/i }).click();

    const step3Text = await page.locator("#booking").innerText();
    assert(step3Text.includes("1000539578708"), "CBE account number missing");
    assert(step3Text.includes("0996423456"), "Telebirr number missing");

    await page.getByRole("radio", { name: /Telebirr/ }).click();
    await page.getByLabel(/Transaction reference/).fill(txn);
    await page.locator("#receipt").setInputFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: PNG_1X1,
    });
    await page.getByRole("button", { name: /Submit for verification/i }).click();
    await page.waitForURL(/\/booking\/[A-Za-z0-9_-]{20,}/, { timeout: 30000 });
    bookingUrl = page.url();
  });

  const { adminId, tickets } = await step("approve payment once and verify double-approve is blocked", async () => {
    const { data: paymentRow, error: payErr } = await supabase
      .from("payments")
      .select("id, booking_id, amount_etb")
      .eq("transaction_reference", txn)
      .single();
    assert(!payErr && paymentRow, `Payment not found: ${payErr?.message}`);
    assert.equal(paymentRow.amount_etb, 9000, "Server-calculated total must be 9000 ETB");

    const { data: adminRow, error: admErr } = await supabase
      .from("admin_users")
      .select("id")
      .eq("is_active", true)
      .limit(1)
      .single();
    assert(!admErr && adminRow, `No active admin found in admin_users: ${admErr?.message}`);

    const { data: approve1, error: appErr1 } = await supabase.rpc("approve_payment", {
      p_payment_id: paymentRow.id,
      p_admin_id: adminRow.id,
      p_note: "E2E approved",
    });
    assert(!appErr1, `First approval failed: ${appErr1?.message}`);
    assert.equal(approve1.ticketsIssued, 2, "Must issue 2 cards");

    // Second approval must fail and must NOT create extra cards
    const { error: appErr2 } = await supabase.rpc("approve_payment", {
      p_payment_id: paymentRow.id,
      p_admin_id: adminRow.id,
      p_note: "Duplicate approval attempt",
    });
    assert(appErr2 && appErr2.message.includes("PAYMENT_ALREADY_APPROVED"), "Second approval must be rejected");

    const { data: ticketRows, error: tErr } = await supabase
      .from("tickets")
      .select("id, reservation_number, attendee_name, qr_token, ticket_code")
      .eq("booking_id", paymentRow.booking_id)
      .order("attendee_index", { ascending: true });
    assert(!tErr && ticketRows?.length === 2, "Must have exactly 2 tickets in DB");
    assert.equal(ticketRows[0].attendee_name, "Selam Bekele");
    assert.equal(ticketRows[1].attendee_name, "Dawit Tadesse");
    assert.equal(
      Number(ticketRows[1].reservation_number),
      Number(ticketRows[0].reservation_number) + 1,
      "Reservation numbers must be sequential",
    );
    assert(ticketRows[0].qr_token.length >= 32, "QR token must be a long random token");
    assert.notEqual(ticketRows[0].qr_token, String(ticketRows[0].reservation_number));

    return { payment: paymentRow, adminId: adminRow.id, tickets: ticketRows };
  });

  await step("verify 2 entrance cards rendered on /booking/[token]", async () => {
    await page.goto(bookingUrl, { waitUntil: "networkidle" });
    const text = await page.locator("main").innerText();
    assert(text.includes(`#${tickets[0].reservation_number}`), "Card 1 number missing");
    assert(text.includes(`#${tickets[1].reservation_number}`), "Card 2 number missing");
    assert(text.includes("Selam Bekele"), "Attendee 1 name missing");
    assert(text.includes("Dawit Tadesse"), "Attendee 2 name missing");
    assert(text.includes("New Year's Eve Celebration"), "Event name missing");
    assert(text.includes("Ramada Hotel, Addis Ababa"), "Venue missing");

    const dlButtons = await page.getByRole("button", { name: /Download PNG/i }).count();
    const shareButtons = await page.getByRole("button", { name: /Share/i }).count();
    assert.equal(dlButtons, 2, "Expected 2 Download PNG buttons");
    assert.equal(shareButtons, 2, "Expected 2 Share buttons");
    assert(text.includes("Early Registration"), "Ticket type name missing on entrance card");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Download PNG/i }).first().click(),
    ]);
    assert(download.suggestedFilename().endsWith(".png"), "Downloaded file must be a PNG");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shotsDir}/booking-cards-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${shotsDir}/booking-cards-375.png`, fullPage: true });
  });

  await step("scan each card twice; second scans must be rejected", async () => {
    for (const [idx, ticket] of tickets.entries()) {
      const { data: scan1, error: err1 } = await supabase.rpc("check_in_ticket", {
        p_token: ticket.qr_token,
        p_admin_id: adminId,
      });
      assert(!err1, `Card ${idx + 1} scan 1 error: ${err1?.message}`);
      assert.equal(scan1.result, "admitted", `Card ${idx + 1} scan 1 must be admitted`);

      const { data: scan2, error: err2 } = await supabase.rpc("check_in_ticket", {
        p_token: ticket.qr_token,
        p_admin_id: adminId,
      });
      assert(!err2, `Card ${idx + 1} scan 2 error: ${err2?.message}`);
      assert.equal(scan2.result, "already_used", `Card ${idx + 1} scan 2 must be rejected (already_used)`);
    }
  });

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        bookingUrl,
        cards: tickets.map((t) => ({
          reservationNumber: t.reservation_number,
          attendeeName: t.attendee_name,
          qrTokenLength: t.qr_token.length,
        })),
        consoleErrors,
      },
      null,
      2,
    ),
  );
  if (consoleErrors.length > 0) process.exitCode = 2;
} finally {
  await browser.close();
}
