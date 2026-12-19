/* Wydeawake: the server's own check of a Paystack payment.
   A shopper's browser can be made to send any amount, so the server never trusts it. It asks Paystack what was
   really paid, prices the order again from js/products.js (the same file the shop uses), and compares.

   Settings (Netlify: Site configuration > Environment variables). Nothing secret is ever written in a file.
     PAYSTACK_SECRET_KEY    the SECRET key from Paystack (sk_test_... to try it, then sk_live_...)
     ORDER_FORM_ENDPOINT    optional: a Formspree form address used ONLY for order emails (not the contact form's);
                            each payment is emailed to the owner through it */
// the shop's own lists, read from js/products.js when the site is deployed (as data: nothing is fetched or run later)
import shop from "../../js/products.js";

const byId = new Map([...shop.PRODUCTS, ...shop.STICKERS].map((p) => [p.id, p]));
const sizesOf = (p) => p.sizes || shop.SIZE_GUIDES[p.guide]?.sizes || shop.SIZES;   // the same rule as the piece's page
const naira = (n) => "₦" + n.toLocaleString("en-NG");

// Nigeria's states, as the checkout's State list spells them; the delivery fee is charged by state
export const STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
  "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT (Abuja)", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"];
// delivery areas (js/products.js): which suit a state, and the usual fee for an address in a state
const zoneOf = (id) => shop.DELIVERY.find((z) => z.id === id);
const fits = (z, state) => (z.states ? z.states.includes(state) : !z.notStates.includes(state));
const feeFor = (state) => Math.min(...shop.DELIVERY.filter((z) => !z.place && fits(z, state)).map((z) => z.fee));
const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// the words that name each state in an address ("FCT (Abuja)" is also written "Abuja" or "FCT")
const STATE_WORDS = STATES.map((s) => [s, s === "FCT (Abuja)" ? ["FCT", "Abuja"] : [s]]);

// the order the checkout page sent: { items: [[id, size, quantity], ...], zone: a DELIVERY id, state }
export function priceOrder(order) {
  if (!order || !Array.isArray(order.items) || !order.items.length || order.items.length > 50) return { ok: false, why: "no items" };
  const lines = [];
  for (const item of order.items) {
    const [id, size, n] = Array.isArray(item) ? item : [];
    const p = byId.get(id);
    if (!p) return { ok: false, why: `unknown piece ${String(id).slice(0, 40)}` };
    if (!Number.isInteger(n) || n < 1 || n > 99) return { ok: false, why: `bad quantity for ${p.name}` };
    if (typeof size !== "string" || (size !== "" && !sizesOf(p).includes(size))) return { ok: false, why: `bad size for ${p.name}` };
    lines.push({ name: p.name, size, n, price: p.price });
  }
  if (!STATES.includes(order.state)) return { ok: false, why: "no such state" };
  const zone = zoneOf(order.zone);
  if (!zone) return { ok: false, why: "no such delivery area" };
  if (!fits(zone, order.state)) return { ok: false, why: `${zone.label} delivery to an address in ${order.state}` };
  const items = lines.reduce((t, l) => t + l.price * l.n, 0);
  const delivery = zone.fee;
  return { ok: true, lines, items, delivery, zone, state: order.state, total: items + delivery };
}

// what the shopper typed at checkout, sent along with the payment (custom_fields)
const fieldOf = (meta, name) => {
  const v = (Array.isArray(meta?.custom_fields) ? meta.custom_fields : []).find((f) => f && f.variable_name === name)?.value;
  return typeof v === "string" ? v.slice(0, 300) : "";
};

// The delivery fee is charged for the state the shopper picked, but the address is typed freely, so it is checked here.
//  - The checkout page always writes the address as "..., <city>, <state>[ <postal code>]". If it doesn't end with the
//    state that was charged, the order was changed on its way to Paystack: the payment doesn't count as confirmed.
//  - If the rest of the address names another state with a higher fee ("Kano" with the Lagos fee), the owner is asked
//    to look again before sending. (A street can share a state's name, so this only asks; it doesn't refuse.)
export function addressCheck(where, priced) {
  if (!priced?.ok) return { tampered: false, warning: "" };
  const end = new RegExp(`,\\s*${reEsc(priced.state)}(\\s+\\d{6})?$`);
  if (!end.test(where)) return { tampered: true, warning: "" };
  const before = where.replace(end, "");
  const other = STATE_WORDS.find(([s, words]) => s !== priced.state && feeFor(s) > priced.delivery
    && words.some((w) => new RegExp(`(^|[^\\p{L}])${reEsc(w)}($|[^\\p{L}])`, "iu").test(before)));
  const charged = `${priced.zone.label} (${priced.delivery ? naira(priced.delivery) : "FREE"})`;
  let warning = other ? `the address mentions ${other[0]} (delivery ${naira(feeFor(other[0]))}) while the fee charged was for ${charged}` : "";
  // a single place (Covenant University): the address should say so
  if (!warning && priced.zone.place && !/covenant|\bCU\b/i.test(before))
    warning = `the free ${priced.zone.label} delivery was chosen, but the address doesn't mention Covenant University`;
  return { tampered: false, warning };
}

// Paystack references made by the checkout page: WA- and 8 letters or numbers (older test orders used 6)
export const REFERENCE = /^WA-[A-Z0-9]{6,8}$/;

// asks Paystack itself (with the secret key) what happened to this payment
export async function checkPayment(reference) {
  if (!REFERENCE.test(reference || "")) return { ok: false, reason: "bad-reference" };
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
  });
  if (res.status === 404 || res.status === 400) return { ok: false, reason: "unpaid" };
  if (!res.ok) throw new Error(`Paystack: ${res.status}`);
  const tx = (await res.json()).data;
  if (!tx || tx.status !== "success") return { ok: false, reason: "unpaid", tx };
  let meta = tx.metadata;
  if (typeof meta === "string") { try { meta = JSON.parse(meta); } catch { meta = {}; } }
  if (!meta || typeof meta !== "object") meta = {};
  const priced = priceOrder(meta.order);
  if (!priced.ok) return { ok: false, reason: "bad-order", why: priced.why, tx, meta };
  if (tx.currency !== "NGN" || tx.amount !== priced.total * 100) return { ok: false, reason: "mismatch", tx, meta, priced };
  const address = addressCheck(fieldOf(meta, "delivery"), priced);
  if (address.tampered) return { ok: false, reason: "address-state", tx, meta, priced };
  return { ok: true, reason: "paid", tx, meta, priced, warning: address.warning };
}

const WHY = {
  mismatch: "the amount paid doesn't match the prices",
  "address-state": "the delivery address doesn't end with the state the delivery fee was charged for",
};

// a plain summary for the owner's inbox, built from the server's own prices (not the shopper's).
// It is a heads-up, never proof: anyone can send an email that looks like this. Only the Paystack dashboard counts.
export function summary(result, reference) {
  const { tx, meta, priced, warning } = result;
  const field = (name) => fieldOf(meta, name);
  const clean = result.ok && !warning;
  const head = result.ok
    ? warning
      ? `PAID, BUT CHECK THE ADDRESS: order ${reference}. Paystack took the full price, but ${warning}. Contact the shopper before sending.`
      : `PAID IN FULL: order ${reference}. Paystack took the full price.`
    : `DO NOT SEND YET: order ${reference} needs checking (${WHY[result.reason] || result.why || result.reason}).`;
  return {
    _subject: (clean ? "Paid order " : "CHECK order ") + reference,
    Result: head,
    "Before you send": `Open Paystack > Transactions, search ${reference}, and check it says Success with the amount above. Only the Paystack dashboard is proof of payment.`,
    "Paid to Paystack": tx ? `${tx.currency} ${naira(tx.amount / 100)}` : "",
    "Should have paid": priced?.ok ? naira(priced.total) : "",
    Items: priced?.ok ? priced.lines.map((l) => `${l.name}${l.size ? ` (${l.size})` : ""} x${l.n} @ ${naira(l.price)}`).join("; ") : "",
    Delivery: field("delivery"),
    "Delivery fee": priced?.ok ? `${priced.delivery ? naira(priced.delivery) : "FREE"}, charged for ${priced.zone.label}` : "",
    Name: field("name"),
    Phone: field("phone"),
    Email: tx?.customer?.email || "",
  };
}
