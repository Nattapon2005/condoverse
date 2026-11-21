import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createResetToken, hashResetToken, isResetTokenUsable } from "../src/lib/password-reset";
import { renderEmailHtml } from "../src/lib/email";
import { bookingDepositAmount, BOOST_PRICES, generateReceiptNumber, verifyStripeSignature } from "../src/lib/payments";
import { generateContractNumber } from "../src/lib/contracts";

test("password reset tokens hash deterministically and respect expiry and single-use", () => {
  const { rawToken, tokenHash, expiresAt } = createResetToken();
  assert.ok(rawToken.length >= 32);
  assert.equal(hashResetToken(rawToken), tokenHash);
  assert.equal(isResetTokenUsable({ expiresAt, usedAt: null }), true);
  assert.equal(isResetTokenUsable({ expiresAt, usedAt: new Date() }), false);
  assert.equal(isResetTokenUsable({ expiresAt: new Date(Date.now() - 1000), usedAt: null }), false);
  assert.equal(isResetTokenUsable(null), false);
});

test("email HTML template escapes untrusted markup and includes action link", () => {
  const html = renderEmailHtml({
    to: "user@example.com",
    subject: "Test",
    heading: "Hello <script>alert(1)</script>",
    body: "Line 1\nLine 2",
    actionLabel: "Open",
    actionUrl: "https://condoverse.local/reset-password?token=abc",
  });
  assert.equal(html.includes("<script>"), false);
  assert.equal(html.includes("&lt;script&gt;"), true);
  assert.equal(html.includes("https://condoverse.local/reset-password?token=abc"), true);
});

test("payment helpers compute server-side amounts, receipt numbers, and verify Stripe signatures", () => {
  assert.equal(bookingDepositAmount("SALE"), 10000);
  assert.equal(bookingDepositAmount("RENT"), 5000);
  assert.equal(BOOST_PRICES.DAYS_7.days, 7);
  assert.equal(BOOST_PRICES.DAYS_30.days, 30);

  const receipt = generateReceiptNumber(new Date("2026-11-21T00:00:00Z"));
  assert.match(receipt, /^RCP-20261121-[A-F0-9]{6}$/);

  const secret = "whsec_test_secret";
  const payload = JSON.stringify({ type: "checkout.session.completed" });
  const timestamp = "1700000000";
  const sig = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  assert.equal(verifyStripeSignature(payload, `t=${timestamp},v1=${sig}`, secret), true);
  assert.equal(verifyStripeSignature(payload, `t=${timestamp},v1=${"0".repeat(64)}`, secret), false);
  assert.equal(verifyStripeSignature(payload, null, secret), false);
});

test("contract number generator uses CV-YYYY-XXXXXX format", () => {
  const num = generateContractNumber(new Date("2026-11-21T00:00:00Z"));
  assert.match(num, /^CV-2026-[A-F0-9]{6}$/);
});

