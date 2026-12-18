/* Wydeawake: the checkout page asks here, right after a payment, whether it really went through in full.
   GET /.netlify/functions/verify-payment?reference=WA-XXXXXX  ->  { ok: true } or { ok: false, reason }
   It answers only yes or no: no amounts or shopper details are sent back. */
import { checkPayment } from "../lib/order.mjs";

const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  if (req.method !== "GET") return reply({ ok: false, reason: "method" }, 405);
  if (!process.env.PAYSTACK_SECRET_KEY) return reply({ ok: false, reason: "not-set-up" }, 503);
  const reference = new URL(req.url).searchParams.get("reference") || "";
  try {
    const { ok, reason } = await checkPayment(reference);
    return reply({ ok, reason }, reason === "bad-reference" ? 400 : 200);
  } catch (err) {
    console.error("verify-payment", reference, err.message);
    return reply({ ok: false, reason: "error" }, 502);
  }
};
