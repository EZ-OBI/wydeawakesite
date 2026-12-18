/* Wydeawake: the server's own check of a Paystack payment.
   A shopper's browser can be made to send any amount, so the server never trusts it. It asks Paystack what was
   really paid, prices the order again from js/products.js (the same file the shop uses), and compares.

   Settings (Netlify: Site configuration > Environment variables). Nothing secret is ever written in a file.
     PAYSTACK_SECRET_KEY    the SECRET key from Paystack (sk_test_... to try it, then sk_live_...)
     ORDER_FORM_ENDPOINT    optional: a Formspree form address; each paid order is emailed to the owner through it
   Netlify sets URL (the site's address) itself. */
import vm from "node:vm";

let catalog = null;
async function getCatalog() {
  if (catalog) return catalog;
  const res = await fetch(new URL("/js/products.js", process.env.URL));
  if (!res.ok) throw new Error(`products.js: ${res.status}`);
  const c = vm.runInNewContext(`${await res.text()}\n;({ PRODUCTS, STICKERS, DELIVERY_FEES, DELIVERY_OTHER })`, {});
  catalog = { byId: new Map([...c.PRODUCTS, ...c.STICKERS].map((p) => [p.id, p])), fees: c.DELIVERY_FEES, other: c.DELIVERY_OTHER };
  return catalog;
}

const naira = (n) => "₦" + n.toLocaleString("en-NG");

// the order the checkout page sent: { items: [[id, size, quantity], ...], method: "delivery" | "pickup", state }
export async function priceOrder(order) {
  const { byId, fees, other } = await getCatalog();
  if (!order || !Array.isArray(order.items) || !order.items.length || order.items.length > 50) return { ok: false, why: "no items" };
  const lines = [];
  for (const item of order.items) {
    const [id, size, n] = Array.isArray(item) ? item : [];
    const p = byId.get(id);
    if (!p) return { ok: false, why: `unknown piece ${String(id).slice(0, 40)}` };
    if (!Number.isInteger(n) || n < 1 || n > 99) return { ok: false, why: `bad quantity for ${p.name}` };
    if (typeof size !== "string" || size.length > 10) return { ok: false, why: `bad size for ${p.name}` };
    lines.push({ name: p.name, size, n, price: p.price });
  }
  const pickup = order.method === "pickup";
  if (!pickup && (typeof order.state !== "string" || !order.state)) return { ok: false, why: "no state" };
  const items = lines.reduce((t, l) => t + l.price * l.n, 0);
  const delivery = pickup ? 0 : (Object.hasOwn(fees, order.state) ? fees[order.state] : other);
  return { ok: true, lines, items, delivery, pickup, total: items + delivery };
}

// asks Paystack itself (with the secret key) what happened to this payment
export async function checkPayment(reference) {
  if (!/^[\w.=-]{1,100}$/.test(reference || "")) return { ok: false, reason: "bad-reference" };
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
  });
  if (res.status === 404 || res.status === 400) return { ok: false, reason: "unpaid" };
  if (!res.ok) throw new Error(`Paystack: ${res.status}`);
  const tx = (await res.json()).data;
  if (!tx || tx.status !== "success") return { ok: false, reason: "unpaid", tx };
  let meta = tx.metadata;
  if (typeof meta === "string") { try { meta = JSON.parse(meta); } catch { meta = {}; } }
  const priced = await priceOrder(meta && meta.order);
  if (!priced.ok) return { ok: false, reason: "bad-order", why: priced.why, tx };
  if (tx.currency !== "NGN" || tx.amount !== priced.total * 100) return { ok: false, reason: "mismatch", tx, priced };
  return { ok: true, reason: "paid", tx, priced };
}

// a plain summary for the owner's inbox, built from the server's own prices (not the shopper's)
export function summary(result, reference) {
  const { tx, priced } = result;
  const field = (name) => (tx?.metadata?.custom_fields || []).find((f) => f.variable_name === name)?.value || "";
  const head = result.ok
    ? `PAID IN FULL: order ${reference}. Safe to send.`
    : `DO NOT SEND YET: order ${reference} needs checking (${result.reason === "mismatch" ? "the amount paid doesn't match the prices" : result.why || result.reason}).`;
  return {
    _subject: (result.ok ? "Paid order " : "CHECK order ") + reference,
    Result: head,
    "Paid to Paystack": tx ? `${tx.currency} ${naira(tx.amount / 100)}` : "",
    "Should have paid": priced?.ok ? naira(priced.total) : "",
    Items: priced?.ok ? priced.lines.map((l) => `${l.name}${l.size ? ` (${l.size})` : ""} x${l.n} @ ${naira(l.price)}`).join("; ") : "",
    Delivery: priced?.ok ? (priced.pickup ? "Pickup (free)" : `${field("delivery")} (fee ${naira(priced.delivery)})`) : field("delivery"),
    Name: field("name"),
    Phone: field("phone"),
    Email: tx?.customer?.email || "",
  };
}
