/* Wydeawake: the checkout page asks here, right after a payment, whether it really went through in full.
   GET /api/verify-payment?reference=WA-XXXXXXXX  ->  { ok: true } or { ok: false, reason }
   It answers only yes or no: no amounts or shopper details are sent back.
   Anyone can call this address, and each call asks Paystack, so Netlify turns away anyone who asks more than
   20 times a minute (rateLimit below). A shopper asks once per payment. */
import { checkPayment, REFERENCE } from "../lib/order.mjs";

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  if (req.method !== "GET") return reply({ ok: false, reason: "method" }, 405);
  if (!process.env.PAYSTACK_SECRET_KEY) return reply({ ok: false, reason: "not-set-up" }, 503);
  const reference = new URL(req.url).searchParams.get("reference") || "";
  if (!REFERENCE.test(reference)) return reply({ ok: false, reason: "bad-reference" }, 400);   // no call to Paystack for junk
  try {
    const { ok, reason } = await checkPayment(reference);
    return reply({ ok, reason });
  } catch (err) {
    console.error("verify-payment", reference, err.message);
    return reply({ ok: false, reason: "error" }, 502);
  }
};

// Netlify only allows a rate limit on a function with its own address, so this check lives at /api/verify-payment
// (js/main.js, VERIFY_URL, asks there). Rate limits in code work on every Netlify plan.
export const config = {
  path: "/api/verify-payment",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
