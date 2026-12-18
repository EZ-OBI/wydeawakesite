/* Wydeawake: Paystack calls this address after every successful payment, even if the shopper closed the page.
   Paste the address into Paystack: Settings > API Keys & Webhooks > Webhook URL:
     https://<the site's address>/.netlify/functions/paystack-webhook
   It checks the message really came from Paystack (signed with the secret key), asks Paystack again about the
   payment, prices the order from js/products.js, and emails the owner "Paid order ..." or "CHECK order ..."
   (through ORDER_FORM_ENDPOINT, if set). Every result is also written to the function's log on Netlify.
   If the email can't be sent (Formspree down, or its monthly limit used up), it answers Paystack with an error, so
   Paystack tries again later and the failure shows in Paystack's webhook log and Netlify's function log. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { checkPayment, summary } from "../lib/order.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("", { status: 405 });
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return new Response("not set up", { status: 503 });

  const raw = await req.text();
  const sent = Buffer.from(req.headers.get("x-paystack-signature") || "");
  const want = Buffer.from(createHmac("sha512", secret).update(raw).digest("hex"));
  if (sent.length !== want.length || !timingSafeEqual(sent, want)) return new Response("", { status: 401 });

  let event;
  try { event = JSON.parse(raw); } catch { return new Response("", { status: 400 }); }
  if (event.event !== "charge.success") return new Response("", { status: 200 });

  const reference = String(event.data?.reference || "");
  try {
    const result = await checkPayment(reference);   // the message is signed, but Paystack's own record decides
    const note = summary(result, reference);
    console.log("paystack-webhook", JSON.stringify(note));
    if (process.env.ORDER_FORM_ENDPOINT) {
      const res = await fetch(process.env.ORDER_FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(note),
      });
      if (!res.ok) throw new Error(`order email not sent: Formspree answered ${res.status}`);
    }
    return new Response("", { status: 200 });
  } catch (err) {
    console.error("paystack-webhook", reference, err.message);
    return new Response("", { status: 500 });   // Paystack tries again later
  }
};
