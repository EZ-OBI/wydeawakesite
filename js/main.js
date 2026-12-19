/* Wydeawake: everything the pages do (no libraries). The clothing list is in js/products.js.

 CONTACT FORM: where messages go.
   FORM_ENDPOINT  a form service address, e.g. a free Formspree form: "https://formspree.io/f/xxxxxxx".
                  Messages then arrive in the owner's inbox and the shopper never leaves the page.
   OWNER_EMAIL    used while FORM_ENDPOINT is empty: "Send" opens the shopper's email app with the
                  message ready to go to this address. */
const FORM_ENDPOINT = "";
const OWNER_EMAIL = "itstemiloluwaojo@gmail.com";

/* CHECKOUT (checkout.html): payment and delivery.
   PAYSTACK_PUBLIC_KEY  the client's PUBLIC key from the Paystack dashboard ("pk_live_..." or "pk_test_..." to try it).
                        While it is empty the page runs as a wireframe: "Pay" shows the thank-you screen and no money moves.
                        Each paid order shows in the Paystack dashboard with the shopper's details and items.
                        NEVER put the SECRET key (sk_...) in this file or any page: it belongs only in the host's settings.
   VERIFY_URL           the payment check on the server (netlify/functions/verify-payment.mjs). It asks Paystack whether the
                        payment went through and whether the amount matches the real prices in js/products.js.
                        Until the site is on Netlify with the secret key set (see OWNER-GUIDE.md) the check can't run:
                        the shopper is then told the order is in and the payment is being confirmed.
   Delivery areas and fees are in js/products.js (DELIVERY), next to the prices. */
const PAYSTACK_PUBLIC_KEY = "";
const VERIFY_URL = "/api/verify-payment";

(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const naira = (n) => "₦" + n.toLocaleString("en-NG");
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byId = new Map([...PRODUCTS, ...STICKERS].map((p) => [p.id, p]));   // stickers can go in the cart too
  const touch = matchMedia("(hover: none)").matches;
  // form rules: an email address; a name, city or town (letters, spaces, . ' -); a Nigerian phone number
  const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
  const NAME = /^[\p{L}][\p{L}\p{M} .'-]{0,59}$/u;
  const PHONE = /^(\+?234|0)[789][01]\d{8}$/;

  // ---------- little message at the bottom of the screen ----------
  const toastEl = document.createElement("div");
  toastEl.className = "toast"; toastEl.setAttribute("role", "status");
  document.body.append(toastEl);
  let toastTimer = 0;
  const toast = (msg) => {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  };

  // ---------- the bag (kept in this browser, so it's still there on every page and after a reload) ----------
  const KEY = "wydeawake-bag";
  const SEP = "|";   // each cart line is "id|size", so one piece in two sizes is two lines
  const lineOf = (key) => { const [id, size = ""] = key.split(SEP); return { key, id, size, p: byId.get(id) }; };
  const load = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY)) || {};
      return new Map(Object.entries(raw).filter(([key, n]) => byId.has(key.split(SEP)[0]) && Number.isInteger(n) && n > 0));
    } catch { return new Map(); }
  };
  let bag = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(bag))); } catch {} };
  const count = () => [...bag.values()].reduce((a, b) => a + b, 0);
  const showCount = (bump) => {
    const n = count();
    $$("[data-bag-count]").forEach((b) => {
      b.textContent = n; b.classList.toggle("has", n > 0);
      if (bump) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
    });
    $$("[data-bag-link]").forEach((a) => a.setAttribute("aria-label", `Cart, ${n} item${n === 1 ? "" : "s"}. Open the cart page`));
    // the W bag icon: filled in when something is in it, a little hop when something is added
    $$("[data-bag-link]").forEach((a) => {
      a.classList.toggle("is-awake", n > 0);
      if (bump) { a.classList.remove("wake"); void a.offsetWidth; a.classList.add("wake"); setTimeout(() => a.classList.remove("wake"), 700); }
    });
  };
  const add = (id, size = "", n = 1) => {
    const key = size ? id + SEP + size : id;
    bag.set(key, Math.min((bag.get(key) || 0) + n, 99)); save(); showCount(true);
    toast(`Added to cart: ${byId.get(id).name}${size ? `, size ${size}` : ""}`);
    renderCart();
  };
  addEventListener("storage", (e) => { if (e.key === KEY) { bag = load(); showCount(); renderCart(); } });   // another tab changed it

  try { localStorage.removeItem("wydeawake-wishlist"); } catch {}   // the old wishlist is gone (the cart does that job)

  // ---------- clothing cards ----------
  // every product photo has a half-size copy ("-480.webp") for small spots, so phones load far less
  const small = (src) => src.replace(/\.webp$/, "-480.webp");
  const pic = (p, label = "Photo") => p.img ? `<img src="${esc(small(p.img))}" alt="" decoding="async">` : `<span>${label}</span>`;
  const priceHtml = (p) => `<p class="price"><strong>${naira(p.price)}</strong></p>`;
  // the photo frame: the second photo (img2) sits on top, hidden, and fades in when the pointer rests on the piece
  const photo = (src) => `<img src="${esc(src)}" srcset="${esc(small(src))} 480w, ${esc(src)} 800w" sizes="(max-width: 760px) 46vw, 25vw" alt="" width="800" height="1000" loading="lazy" decoding="async">`;
  const shots = (p) => p.cycle
    ? `<div class="shots cycle" data-cycle>${[p.img, p.img2, ...(p.more || [])].filter(Boolean).map((src, i) => photo(src).replace("<img ", `<img class="${i ? "" : "is-on"}" `)).join("")}</div>`
    : p.img
    ? `<div class="shots${p.img2 ? " has-2" : ""}">${photo(p.img)}${p.img2 ? photo(p.img2) : ""}</div>`
    : `<div class="shots ph" role="img" aria-label="Photo to come"><span>Photo</span></div>`;
  const pageOf = (p) => p.page || `product.html?id=${encodeURIComponent(p.id)}`;
  // each piece: its photo, then its name and price underneath in small capitals
  const card = (p) => `
    <li class="item">
      <a class="shots-link" href="${pageOf(p)}">${shots(p)}<span class="item-cap"><span class="item-name">${esc(p.name)}</span><span class="item-price">${naira(p.price)}</span></span></a>
    </li>`;
  const matches = (q) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return PRODUCTS.filter((p) => words.every((w) => p.name.toLowerCase().includes(w)));
  };

  // the clothes fill the main grid; the sticker pack (it has its own page) sits in its own centred section below
  const clothes = PRODUCTS.filter((p) => !p.page), packs = PRODUCTS.filter((p) => p.page);
  $$('[data-grid="stickers"]').forEach((g) => (g.innerHTML = packs.map(card).join("")));
  // home page: the clothes, in the order of js/products.js
  $$('[data-grid="home"]').forEach((g) => (g.innerHTML = clothes.map(card).join("")));
  // shop page: everything, or what was searched for (shop.html?q=...)
  const shopGrid = $('[data-grid="all"]');
  if (shopGrid) {
    const q = (new URLSearchParams(location.search).get("q") || "").trim();
    const list = q ? matches(q) : clothes;   // a search shows every match together, the pack included
    shopGrid.innerHTML = list.map(card).join("");
    if (q) $("[data-sk-feature]").hidden = true;
    const info = $("[data-shop-info]");
    if (q) info.innerHTML = `${list.length} result${list.length === 1 ? "" : "s"} for “${esc(q)}”. <a href="shop.html">Show everything</a>`;
    else info.textContent = "";   // no line when showing everything
    $("[data-shop-empty]").hidden = list.length > 0;
  }
  // a piece with cycle: true (the sticker pack) shows its other photos (the five stickers) in turn while the pointer
  // rests on it: the first sticker straight away, then the next every 3 seconds, round and round; leaving goes back to the sheet
  $$("[data-cycle]").forEach((box) => {
    const item = box.closest(".item"), imgs = $$("img", box);
    let k = 0, timer = 0, settle = 0;
    // get every sticker ready before the first hover, so none has to load or unpack at that moment
    imgs.forEach((m) => { m.loading = "eager"; m.decode?.().catch(() => {}); });
    // the new photo fades in ON TOP while the old one stays fully shown underneath (no see-through moment),
    // then the old one is put away
    const show = (n) => {
      const old = imgs[k]; k = n % imgs.length;
      if (old === imgs[k]) return;
      imgs.forEach((m) => m.classList.remove("was-on"));
      old.classList.replace("is-on", "was-on"); imgs[k].classList.add("is-on");
      clearTimeout(settle); settle = setTimeout(() => old.classList.remove("was-on"), 500);
    };
    const next = () => show(k + 1 < imgs.length ? k + 1 : 1);   // photo 0 (the sheet) only shows at rest
    const start = () => { if (timer) return; show(1); timer = setInterval(next, 3000); };
    const stop = () => { clearInterval(timer); timer = 0; show(0); };
    item.addEventListener("mouseenter", start);
    item.addEventListener("mouseleave", stop);
    item.addEventListener("focusin", start);
    item.addEventListener("focusout", (e) => { if (!item.contains(e.relatedTarget)) stop(); });
  });

  // ---------- one piece's own page: product.html?id=... ----------
  // a photo collage (one big photo, three smaller ones beside it; click a small one to swap it into the big spot),
  // then a big bold name, price, square size boxes with a size guide, quantity, Add to cart and details.
  // Photos: img, img2 and more[] in products.js; empty spots show "Photo n" boxes until more photos come
  const pd = $("[data-product]");
  if (pd) {
    const p = byId.get(new URLSearchParams(location.search).get("id") || "");
    if (p?.page) location.replace(p.page);   // the sticker pack has its own page
    else if (!p) {
      pd.innerHTML = `<div class="pd-missing"><h1>Piece not found</h1><p>It may have moved. <a href="shop.html">See everything in the shop</a></p></div>`;
    } else {
      document.title = `${p.name} · WYDE AWAKE.`;
      const photos = [p.img, p.img2, ...(p.more || [])].filter(Boolean);
      const chart = SIZE_GUIDES[p.guide];                          // no chart: no "Size guide" link
      const sizes = p.sizes || chart?.sizes || SIZES;
      const order = photos.map((_, i) => i);                     // which photo sits in each spot (spot 0 is the big one)
      const img = (src, attrs = "") => `<img src="${esc(src)}" alt="" width="800" height="1000" decoding="async" ${attrs}>`;
      const smalls = [];
      for (let k = 1; k < photos.length; k++) {                    // only real photos: no empty spots
        smalls.push(`<button class="pd-small" type="button" data-spot="${k}" aria-label="Show photo ${k + 1} large">${img(photos[k], 'loading="lazy"')}</button>`);
      }
      // the chart reads like the brand's own: one row per measurement, one column per size, in inches
      const guide = chart ? `
        <dialog class="pd-guide" data-guide aria-labelledby="guide-title">
          <div class="pd-guide-head"><h2 id="guide-title">Size guide</h2><button class="x" type="button" data-guide-close aria-label="Close size guide">×</button></div>
          <div class="pd-guide-scroll"><table>
            <thead><tr><th scope="col">Inches</th>${chart.sizes.map((s) => `<th scope="col">${esc(s)}</th>`).join("")}</tr></thead>
            <tbody>${chart.rows.map(([name, ...v]) => `<tr><th scope="row">${esc(name)}</th>${v.map((n) => `<td>${esc(n)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table></div>
          <p class="pd-guide-note">Measurements of the garment, in inches. "Round" means all the way around.</p>
        </dialog>` : "";
      pd.innerHTML = `
        <div class="pd-gallery${photos.length > 1 ? "" : " solo"}">
          <div class="pd-main" role="img" aria-label="${esc(p.name)}">${photos.map((src, i) => img(src, `class="${i ? "" : "is-on"}" data-big="${i}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}`)).join("")}</div>
          ${smalls.join("")}
        </div>
        <div class="pd-info">
          <h1>${esc(p.name)}</h1>
          <p class="pd-price"><strong>${naira(p.price)}</strong></p>
          <form class="pd-form" data-pd-form novalidate>
            ${sizes.length ? `
            <fieldset class="pd-sizes">
              <legend>Size</legend>
              <div class="pd-size-row">${sizes.map((s) => `<label class="pd-size"><input type="radio" name="size" value="${esc(s)}"><span>${esc(s)}</span></label>`).join("")}${chart ? `<button class="pd-guide-btn" type="button" data-guide-open>Size guide</button>` : ""}</div>
            </fieldset>
            ` : ""}
            <div class="pd-qty-wrap">
              <label for="pd-qty">Quantity</label>
              <div class="pd-qty"><button type="button" data-pd-step="-1" aria-label="One less">−</button><input id="pd-qty" name="qty" type="number" inputmode="numeric" min="1" max="99" value="1"><button type="button" data-pd-step="1" aria-label="One more">+</button></div>
            </div>
            <button class="btn pd-add" type="submit" value="cart">Add to cart</button>
            <button class="btn pd-add buy-now" type="submit" value="buy">Buy now</button>
            <p class="pd-msg" data-pd-msg role="status"></p>
          </form>
          ${p.details && p.details.length ? `<ul class="pd-details">${p.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
        </div>
        ${guide}`;
      // a long word in the name (e.g. "2swag4ever") would break mid-word: shrink that title until every word fits
      const h1 = $(".pd-info h1", pd);
      const fitTitle = () => {
        h1.style.fontSize = ""; h1.style.overflowWrap = "normal";
        let size = parseFloat(getComputedStyle(h1).fontSize);
        while (h1.scrollWidth > h1.clientWidth + 1 && size > 20) h1.style.fontSize = `${--size}px`;
        h1.style.overflowWrap = "";
      };
      fitTitle();
      addEventListener("resize", fitTitle);
      document.fonts?.ready.then(fitTitle);
      const form = $("[data-pd-form]", pd), qty = form.elements.qty, msg = $("[data-pd-msg]", pd);
      const bigs = $$("[data-big]", pd), dialog = $("[data-guide]", pd);
      // a small photo and the big one trade places: the big spot crossfades, the small spot fades in its new photo
      const swap = (k) => {
        [order[0], order[k]] = [order[k], order[0]];
        bigs.forEach((m) => m.classList.toggle("is-on", +m.dataset.big === order[0]));
        const small = $(`[data-spot="${k}"] img`, pd);
        small.style.opacity = 0;
        setTimeout(() => { small.src = photos[order[k]]; small.style.opacity = ""; }, 200);
      };
      const fix = (n) => Math.min(99, Math.max(1, parseInt(n, 10) || 1));
      pd.addEventListener("click", (e) => {
        const step = e.target.closest("[data-pd-step]");
        if (step) qty.value = fix(fix(qty.value) + +step.dataset.pdStep);
        const spot = e.target.closest("[data-spot]");
        if (spot) swap(+spot.dataset.spot);
        if (e.target.closest("[data-guide-open]")) dialog.showModal();
        if (e.target.closest("[data-guide-close]") || (dialog && e.target === dialog)) dialog.close();   // × or a click outside the box
      });
      qty.addEventListener("change", () => (qty.value = fix(qty.value)));
      form.addEventListener("change", (e) => { if (e.target.name === "size") { msg.textContent = ""; form.classList.remove("need-size"); } });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const picked = $("input[name=size]:checked", form);
        if (sizes.length && !picked) { msg.textContent = "Choose a size first."; form.classList.add("need-size"); $("input[name=size]", form).focus(); return; }
        qty.value = fix(qty.value);
        add(p.id, picked ? picked.value : "", +qty.value);
        if (e.submitter?.value === "buy") location.href = "checkout.html";   // Buy now: straight to checkout
      });
    }
  }

  // ---------- the sticker page (stickers.html): the pack animation, then the stickers can be picked ----------
  // The animation plays once: the five stickers rise out of the pack and fly to their places. It is drawn with the
  // real cut-outs (moved by the browser at the screen's own frame rate), so it runs smoothly and sharp at any size.
  // When it ends, pointing at a sticker (or the pack) shows its name and price; clicking (or tapping) it opens a
  // pop-up with the photo, a quantity, Add to cart and Buy now. A sticker clicked while it is still flying is
  // remembered, and its pop-up opens the moment the animation ends. Under the animation: buy the whole pack.
  const sk = $("[data-stickers]");
  if (sk) {
    const pack = PRODUCTS.find((p) => p.page === "stickers.html");
    const BAG = [360, 447, 270];                           // the pack: centre x, centre y and width on the 720 square
    const pct = (v) => (v / 7.2).toFixed(2) + "%";         // a pixel of the 720 x 720 animation, as a share of the stage
    const fix = (n) => Math.min(99, Math.max(1, parseInt(n, 10) || 1));
    const stepper = (id, label) => `
      <div class="pd-qty sk-qty"><button type="button" data-sk-step="-1" aria-label="One less">−</button><input id="${id}" type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="${label}"><button type="button" data-sk-step="1" aria-label="One more">+</button></div>`;
    const spot = (s) => {
      const [x0, y0, x1, y1] = s.at, mid = (x0 + x1) / 2;
      const side = (mid < 180 ? " to-left" : mid > 540 ? " to-right" : "") + (y1 < 320 ? " tag-up" : "");   // labels stay on screen; the top row's sit above
      return `<button class="sk-spot${side}" type="button" data-sk-open="${s.id}" style="left: ${pct(x0)}; top: ${pct(y0)}; width: ${pct(x1 - x0)}; height: ${pct(y1 - y0)}" aria-label="${esc(s.name)}, ${naira(s.price)}">
          <span class="sk-tag" aria-hidden="true"><b>${esc(s.name)}</b><span>${naira(s.price)}</span><small class="sk-hint">Tap to buy</small></span>
        </button>`;
    };
    sk.innerHTML = `
      <div class="wrap sk-in">
        <h1 class="sk-title sk-rise">${esc(pack.name)}</h1>
        <div class="sk-stage sk-rise" data-stage>
          <div class="sk-scene" role="img" aria-label="The Wyde x Pollo sticker pack: its five stickers come out of the pack" data-scene>
            ${STICKERS.map((s) => `<img class="sk-fly" src="${s.art}" alt="" data-fly="${s.id}" style="left: ${pct(s.fly[0] - s.fly[2] / 2)}; top: ${pct(s.fly[1])}; width: ${pct(s.fly[2])}; --turn: ${s.fly[3]}deg">`).join("")}
            <img class="sk-bag" src="images/stickers/bag-empty.webp" alt="" data-fly="${pack.id}" style="left: ${pct(BAG[0] - BAG[2] / 2)}; top: ${pct(BAG[1])}; width: ${pct(BAG[2])}">
            <img class="sk-bag sk-bag-full" src="images/stickers/bag-full.webp" alt="" data-bag-full style="left: ${pct(BAG[0] - BAG[2] / 2)}; top: ${pct(BAG[1])}; width: ${pct(BAG[2])}">
          </div>
          ${[pack, ...STICKERS].map(spot).join("")}
        </div>
        <form class="sk-all sk-rise" data-sk-all novalidate>
          <p class="sk-all-name"><b>All ${STICKERS.length} stickers</b><span>${naira(pack.price)} a pack</span></p>
          ${stepper("sk-all-qty", "How many packs")}
          <button class="sk-buy-all" type="submit">Buy all</button>
        </form>
      </div>
      <dialog class="sk-pop" data-sk-pop aria-labelledby="sk-pop-name">
        <button class="x sk-pop-x" type="button" data-sk-close aria-label="Close">×</button>
        <div class="sk-pop-in">
          <div class="sk-pop-pic"><img src="" alt="" width="800" height="1000" data-sk-pop-img></div>
          <form class="sk-pop-info" data-sk-pop-form novalidate>
            <h2 id="sk-pop-name" data-sk-pop-name></h2>
            <p class="sk-pop-price" data-sk-pop-price></p>
            <div class="pd-qty-wrap">
              <label for="sk-pop-qty">Quantity</label>
              ${stepper("sk-pop-qty", "Quantity")}
            </div>
            <button class="btn pd-add" type="submit" value="cart">Add to cart</button>
            <button class="btn pd-add buy-now" type="submit" value="buy">Buy now</button>
          </form>
        </div>
      </dialog>`;
    const stage = $("[data-stage]", sk), scene = $("[data-scene]", sk);
    const pop = $("[data-sk-pop]", sk), popForm = $("[data-sk-pop-form]", sk), popQty = $("#sk-pop-qty", sk);
    const allForm = $("[data-sk-all]", sk), allQty = $("#sk-all-qty", sk);
    let picked = null, waiting = null;                     // waiting: a sticker clicked before the animation ended
    const ready = () => {
      if (stage.classList.contains("is-ready")) return;
      stage.classList.add("is-ready");
      scene.classList.remove("is-playing");
      if (waiting) openPop(waiting);
    };
    const play = () => {
      scene.classList.add("is-playing");
      const u = stage.offsetWidth / 720;                   // one pixel of the 720 square, on this screen
      // every sticker starts hidden inside the pack, rises out of its top and carries straight on to its place, in one
      // unbroken movement: no stop at the opening. The bend from rising to flying out is rounded off (corner cutting),
      // and the keyframes are spaced by distance, so the speed never jumps. They leave one after another, a moment apart.
      const runs = STICKERS.map((s, i) => {
        const [x, y, , turn] = s.fly;
        let pts = [
          [BAG[0] + (x - BAG[0]) * 0.12 - x, BAG[1] - y, 0, 0.66],         // inside the pack: [x, y, turn, size]
          [BAG[0] + (x - BAG[0]) * 0.3 - x, 228 - y, turn * 0.3, 0.8],     // passing over its top
          [0, 0, turn, 1],                                                  // in place
        ];
        for (let k = 0; k < 3; k++) {                                       // round the bend
          const next = [pts[0]];
          for (let j = 0; j < pts.length - 1; j++) {
            const a = pts[j], b = pts[j + 1];
            next.push(a.map((v, n) => v * 0.75 + b[n] * 0.25), a.map((v, n) => v * 0.25 + b[n] * 0.75));
          }
          next.push(pts[pts.length - 1]);
          pts = next.filter((p, j) => j === 0 || j === next.length - 1 || (j !== 1 && j !== next.length - 2));
        }
        const len = [0];
        for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
        return $(`[data-fly="${s.id}"]`, scene).animate(pts.map((p, j) => ({
          offset: len[j] / len[len.length - 1],
          transform: `translate(${p[0] * u}px, ${p[1] * u}px) rotate(${p[2]}deg) scale(${p[3]})`,
        })), { duration: 1900, delay: 300 + i * 70, easing: "cubic-bezier(.3, .05, .2, 1)", fill: "both" });
      });
      // the pack shows its stickers through the plastic, then is empty once they have left it
      runs.push($("[data-bag-full]", scene).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 580, easing: "ease-in-out", fill: "both" }));
      Promise.all(runs.map((r) => r.finished)).then(ready, ready);
    };
    // the page opens like the home and shop grids: the title, the pack and "Buy all" fade in and float up in turn,
    // then the stickers fly out once the pack has nearly risen into place
    const rise = () => $$(".sk-rise", sk).forEach((el, i) => {
      el.style.setProperty("--d", i * 110 + "ms");
      el.classList.add("in");
      el.addEventListener("transitionend", function done(e) {
        if (e.target !== el || e.propertyName !== "opacity") return;
        el.removeEventListener("transitionend", done); el.classList.remove("sk-rise", "in"); el.style.removeProperty("--d");
      });
    });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { $$(".sk-rise", sk).forEach((el) => el.classList.remove("sk-rise")); ready(); }
    else {
      // every picture loaded and unpacked before it starts, so it never stalls halfway (a slow one holds things up 2.5 s at most)
      Promise.race([Promise.all($$("img", scene).map((img) => img.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 2500))])
        .then(() => requestAnimationFrame(() => { rise(); setTimeout(play, 450); }));
    }
    const openPop = (id) => {
      picked = byId.get(id);
      $("[data-sk-pop-img]", pop).src = picked.img;
      $("[data-sk-pop-name]", pop).textContent = picked.name;
      $("[data-sk-pop-price]", pop).textContent = naira(picked.price);
      popQty.value = 1;
      pop.showModal();
    };
    // phones (no pointer to hover with): the first tap on a sticker shows its name and price, a second tap on it
    // opens the pop-up; a tap anywhere else hides the label again
    const touch = matchMedia("(hover: none)");
    const label = (b) => $$("[data-sk-open]", sk).forEach((x) => x.classList.toggle("is-picked", x === b));
    sk.addEventListener("click", (e) => {
      const open = e.target.closest("[data-sk-open]");
      if (open && stage.classList.contains("is-ready")) {
        if (touch.matches && !open.classList.contains("is-picked")) label(open);
        else { label(null); openPop(open.dataset.skOpen); }
      } else if (!e.target.closest("[data-sk-pop]")) label(null);
      const flying = !stage.classList.contains("is-ready") && e.target.closest("[data-fly]");
      if (flying) {                                         // clicked while it is still moving: open it when it lands
        waiting = flying.dataset.fly;
      }
      const step = e.target.closest("[data-sk-step]");
      if (step) { const q = $("input", step.parentElement); q.value = fix(fix(q.value) + +step.dataset.skStep); }
      if (e.target.closest("[data-sk-close]") || e.target === pop) pop.close();   // × or a click outside the box
    });
    $$(".sk-qty input", sk).forEach((q) => q.addEventListener("change", () => (q.value = fix(q.value))));
    popForm.addEventListener("submit", (e) => {
      e.preventDefault();
      add(picked.id, "", fix(popQty.value));
      if (e.submitter?.value === "buy") location.href = "checkout.html";
      else pop.close();
    });
    allForm.addEventListener("submit", (e) => {           // Buy all: the whole pack (all five stickers), then checkout
      e.preventDefault();
      add(pack.id, "", fix(allQty.value));
      location.href = "checkout.html";
    });
  }

  // ---------- search bar: drops down over the top of the screen ----------
  const search = $("[data-search]"), scrim = $("[data-scrim]");
  const input = search && $("input", search), results = search && $("[data-results]", search);   // the checkout page has no search
  let lastFocus = null;
  const openSearch = () => {
    lastFocus = document.activeElement;
    search.hidden = false; scrim.hidden = false;
    document.body.classList.add("search-on");                 // the header (and logo) stays on top, the bar drops out from under it
    $("[data-head]").classList.remove("menu-open");
    void search.offsetWidth; search.classList.add("is-open"); scrim.classList.add("is-open");   // start from the hidden pose
    setTimeout(() => input.focus(), 60);
    $$("[data-search-open]").forEach((b) => b.setAttribute("aria-expanded", "true"));
  };
  const closeSearch = () => {
    search.classList.remove("is-open"); scrim.classList.remove("is-open");
    setTimeout(() => { if (!search.classList.contains("is-open")) { search.hidden = true; scrim.hidden = true; document.body.classList.remove("search-on"); } }, 360);
    $$("[data-search-open]").forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };
  const mark = (name, q) => {
    let html = esc(name);
    q.toLowerCase().split(/\s+/).filter(Boolean).forEach((w) => {
      html = html.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"), "<mark>$1</mark>");
    });
    return html;
  };
  const showResults = () => {
    const q = input.value.trim();
    if (!q) { results.innerHTML = ""; return; }
    const list = matches(q);
    results.innerHTML = list.length
      ? list.slice(0, 6).map((p) => `
          <div class="hit">
            <div class="ph" aria-hidden="true">${pic(p)}</div>
            <b>${mark(p.name, q)}</b>
            ${priceHtml(p)}
            <a class="add" href="${pageOf(p)}">View</a>
          </div>`).join("") + `<a class="hit-all" href="shop.html?q=${encodeURIComponent(q)}">See all ${list.length} result${list.length === 1 ? "" : "s"} in the shop</a>`
      : `<p class="hit-none">Nothing matches “${esc(q)}”. Try another word, like “tee” or “pants”.</p>`;
  };
  if (search) {
    // the search button opens the bar, and closes it again (the header stays clickable while it is open)
    $$("[data-search-open]").forEach((b) => b.addEventListener("click", () => (search.classList.contains("is-open") ? closeSearch() : openSearch())));
    $("[data-search-close]").addEventListener("click", closeSearch);
    scrim.addEventListener("click", closeSearch);
    input.addEventListener("input", showResults);
    $("form", search).addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (q) location.href = `shop.html?q=${encodeURIComponent(q)}`;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && search.classList.contains("is-open")) closeSearch();
      if (e.key === "/" && !search.classList.contains("is-open") && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    });
  }

  // ---------- the cart: a pop-up while pointing at the cart icon, and the cart page (cart.html) ----------
  const roots = $$("[data-cart-root]");
  function renderCart() {
    const rows = [...bag].map(([key, n]) => ({ ...lineOf(key), n }));
    const total = rows.reduce((t, { p, n }) => t + p.price * n, 0);
    roots.forEach((root) => {
      $("[data-cart-full]", root).hidden = !rows.length;
      $("[data-cart-empty]", root).hidden = !!rows.length;
      $("[data-cart-lines]", root).innerHTML = rows.map(({ key, p, size, n }) => `
        <li class="line">
          <div class="ph" aria-hidden="true">${pic(p)}</div>
          <div class="line-info">
            <b>${esc(p.name)}</b>
            ${size ? `<small class="line-size">Size ${esc(size)}</small>` : ""}
            ${priceHtml(p)}
            <span class="qty" role="group" aria-label="How many ${esc(p.name)}">
              <button type="button" data-qty="${esc(key)}" data-step="-1" aria-label="One less">−</button>
              <span>${n}</span>
              <button type="button" data-qty="${esc(key)}" data-step="1" aria-label="One more">+</button>
            </span>
          </div>
          <div class="line-end">
            <strong>${naira(p.price * n)}</strong>
            <button class="remove" type="button" data-remove="${esc(key)}" aria-label="Remove ${esc(p.name)}${size ? `, size ${esc(size)}` : ""}">×</button>
          </div>
        </li>`).join("");
      $$("[data-cart-items]", root).forEach((el) => (el.textContent = count()));
      $$("[data-cart-word]", root).forEach((el) => (el.textContent = count() === 1 ? "item" : "items"));
      $$("[data-cart-total]", root).forEach((el) => (el.textContent = naira(total)));
    });
    renderCheckout();
  }
  // − + × work the same in the pop-up and on the cart page
  roots.forEach((root) => root.addEventListener("click", (e) => {
    const q = e.target.closest("[data-qty]"), r = e.target.closest("[data-remove]");
    if (q) {
      const n = (bag.get(q.dataset.qty) || 0) + +q.dataset.step;
      if (n > 0) bag.set(q.dataset.qty, Math.min(n, 99)); else bag.delete(q.dataset.qty);
    } else if (r) bag.delete(r.dataset.remove);
    else return;
    save(); showCount(); renderCart();
  }));

  // ---------- checkout page: contact, delivery address, delivery area, then pay online ----------
  // Two columns like a hosted shop checkout: the form on the left, the order on the right (on phones the order is a
  // bar at the top that opens). "Save this information for next time" keeps the details in this browser only.
  const co = $("[data-co]");
  const coForm = co && $("[data-co-form]", co);
  const DKEY = "wydeawake-details";
  const STATES = co ? Object.fromEntries($$("select[name=state] option", co).filter((o) => o.value).map((o) => [o.value, 1])) : {};
  const KEEP = ["email", "firstname", "lastname", "where", "hall", "address", "apt", "city", "state", "postal", "phone"];
  // delivery areas (js/products.js): which ones suit a state, and how a fee reads
  const zoneOf = (id) => DELIVERY.find((z) => z.id === id);
  const fits = (z, state) => (z.states ? z.states.includes(state) : !z.notStates.includes(state));
  const feeText = (n) => (n ? naira(n) : "FREE");
  let orderDone = false;
  function coTotals() {
    const rows = [...bag].map(([key, n]) => ({ ...lineOf(key), n }));
    const sub = rows.reduce((t, { p, n }) => t + p.price * n, 0);
    // Covenant University, or outside it: then the state decides the fee (Lagos, or anywhere else)
    const f = coForm.elements, state = f.state.value, where = f.where.value;
    const zone = where === "cu" ? zoneOf("cu") : where === "out" && state ? DELIVERY.find((z) => !z.place && fits(z, state)) : null;
    const ship = zone ? zone.fee : null;
    return { rows, sub, ship, zone, state, total: sub + (ship || 0) };
  }
  let lastZone = "";   // the delivery area last shown, so a new fee pulses once
  function renderCheckout() {
    if (!co || orderDone) return;
    const { rows, sub, ship, total } = coTotals();
    $("[data-co-empty]", co).hidden = !!rows.length;
    coForm.hidden = !rows.length;
    const lines = rows.map(({ p, size, n }) => `
      <li>
        <div class="co-thumb"><div class="ph" aria-hidden="true">${pic(p)}</div><span class="co-qty"><span class="sr-only">Quantity </span>${n}</span></div>
        <span class="co-name"><b>${esc(p.name)}</b>${size ? `<small>${esc(size)}</small>` : ""}</span>
        <strong>${naira(p.price * n)}</strong>
      </li>`).join("");
    const put = (sel, val, key = "textContent") => $$(sel, co).forEach((el) => (el[key] = val));   // the side summary and the phone's drop-down
    put("[data-co-lines]", lines, "innerHTML");
    put("[data-co-count]", count());
    put("[data-co-sub]", naira(sub));
    put("[data-co-ship]", ship === null ? "Choose where we deliver" : feeText(ship));
    put("[data-co-total]", naira(total));
    // the form answers as it's filled in: the right fields open, and the fee shows (and pulses) as soon as it's known
    const where = coForm.elements.where.value, zone = coTotals().zone;
    const fee = (id) => feeText(zoneOf(id).fee);
    $("[data-co-cu]", co).hidden = where !== "cu";
    $("[data-co-delivery]", co).hidden = where !== "out";
    $("[data-co-outfee]", co).textContent = where === "out" && zone ? feeText(zone.fee) : `${fee("lagos")} – ${fee("outside")}`;
    // "Shipping method": the area and its fee, as soon as it is known (a hosted-checkout style box)
    $("[data-co-shipsec]", co).hidden = !zone;   // shows once the area is known
    if (zone) $("[data-co-shipbox]", co).innerHTML = `<b>${esc(zone.label)}</b><b>${zone.fee ? naira(zone.fee) + ".00" : "FREE"}</b>`;
    if (zone && zone.id !== lastZone) $$("[data-co-ship], [data-co-outfee], [data-co-shipbox]", co).forEach((el) => { el.classList.remove("co-pulse"); void el.offsetWidth; el.classList.add("co-pulse"); });
    lastZone = zone?.id || "";
  }
  if (co) {
    const f = coForm.elements, note = $("[data-co-note]", co);
    const say = (msg) => (note.textContent = msg);
    try {   // details saved on an earlier visit
      const saved = JSON.parse(localStorage.getItem(DKEY));
      if (saved) { KEEP.forEach((k) => { if (saved[k]) f[k].value = saved[k]; }); f.remember.checked = true; }
    } catch {}
    $$("input[name=where]", coForm).forEach((r) => r.addEventListener("change", renderCheckout));
    f.state.addEventListener("change", renderCheckout);
    // "Lagos" typed in the address: the address is in Lagos State, so the state (and the Lagos fee) follows
    const LAGOS = /(^|[^\p{L}])lagos($|[^\p{L}])/iu;
    const lagosTyped = () => {
      if (LAGOS.test(`${f.address.value} ${f.apt.value} ${f.city.value}`) && f.state.value !== "Lagos") f.state.value = "Lagos";
      renderCheckout();
    };
    ["address", "apt", "city"].forEach((k) => f[k].addEventListener("input", lagosTyped));
    const fresh = (e) => {
      e.target.removeAttribute("aria-invalid");
      const err = e.target.closest("label")?.nextElementSibling;
      if (err && err.classList.contains("co-err")) { err.remove(); e.target.removeAttribute("aria-describedby"); }
      say("");
    };   // an old warning goes once they start fixing things
    coForm.addEventListener("input", fresh); coForm.addEventListener("change", fresh);

    // paid: "yes" (the server confirmed it), "unknown" (the check couldn't run), or undefined (wireframe, no payment)
    const finish = (ref, d, paid) => {
      orderDone = true;
      bag.clear(); save(); showCount(); renderCart();
      coForm.hidden = true;
      $("[data-done-title]", co).textContent = `Thank you, ${d.first}!`;
      $("[data-done-ref]", co).textContent = ref;
      $("[data-done-email]", co).textContent = d.email;
      $("[data-done-how]", co).textContent = `We'll deliver to ${d.where}, and call ${d.phone} before we arrive.`;
      $("[data-done-test]", co).hidden = !!PAYSTACK_PUBLIC_KEY;
      $("[data-done-pending]", co).hidden = paid !== "unknown";   // not confirmed yet: say so, don't claim it
      $("[data-co-done]", co).hidden = false;
      scrollTo(0, 0); $("[data-co-done]", co).focus({ preventScroll: true });
    };
    // asks the server whether Paystack really took the full, real price: "yes", "no", or "unknown" when the check isn't
    // set up yet or can't be reached. "unknown" still shows the order as placed (Paystack has the payment either way),
    // but says the payment is still being confirmed; the owner confirms it in the Paystack dashboard.
    const confirmPaid = async (ref) => {
      if (!VERIFY_URL) return "unknown";
      try {
        const r = await fetch(`${VERIFY_URL}?reference=${encodeURIComponent(ref)}`, { headers: { Accept: "application/json" } });
        if (r.headers.get("Content-Type")?.includes("application/json")) {
          const a = await r.json();
          if (a.ok === true) return "yes";
          if (["unpaid", "mismatch", "bad-order", "address-state"].includes(a.reason)) return "no";
        }
        return "unknown";
      } catch { return "unknown"; }
    };
    // an order number Paystack hasn't seen before: WA- and 8 random letters and numbers (no 0/O or 1/I, which look alike)
    const newRef = () => {
      const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", n = crypto.getRandomValues(new Uint8Array(8));
      return "WA-" + [...n].map((b) => abc[b % abc.length]).join("");
    };
    const loadPaystack = () => window.PaystackPop ? Promise.resolve() : new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "https://js.paystack.co/v1/inline.js"; s.onload = ok; s.onerror = fail;
      document.head.append(s);
    });

    coForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      $$("[aria-invalid]", coForm).forEach((el) => el.removeAttribute("aria-invalid"));
      $$(".co-err", coForm).forEach((el) => el.remove());
      const { rows, sub, ship, total, zone } = coTotals();
      if (!rows.length) return;
      const v = (k) => f[k].value.trim();
      const cu = f.where.value === "cu";
      const d = {
        email: v("email"), first: v("firstname"), last: v("lastname"), phone: v("phone"),
        ...(cu ? { address: `${v("hall")}, Covenant University`, apt: "", city: "Ota", state: "Ogun", postal: "" }
          : { address: v("address"), apt: v("apt"), city: v("city"), state: f.state.value, postal: v("postal") }),
      };
      d.name = `${d.first} ${d.last}`;
      d.where = [d.address, d.apt, d.city, d.state + (d.postal ? " " + d.postal : "")].filter(Boolean).join(", ");
      // the message shows right under the field (on a phone the Pay button is far below it) and under Pay now
      const bad = (el, msg) => {
        const err = document.createElement("small");
        err.className = "co-err"; err.id = `${el.name}-err`; err.textContent = msg;
        (el.closest("label") || el).after(err); el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", err.id);
        el.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus({ preventScroll: true }); say(msg);
      };
      if (!EMAIL.test(d.email) || d.email.length > 120) return bad(f.email, "Enter an email for your receipt.");
      if (!NAME.test(d.first)) return bad(f.firstname, "Enter your first name.");
      if (!NAME.test(d.last)) return bad(f.lastname, "Enter your last name.");
      if (!f.where.value) return bad($("input[name=where]", coForm), "Choose Covenant University or outside it.");
      if (cu) {
        if (v("hall").length < 2 || /[<>]/.test(v("hall"))) return bad(f.hall, "Enter your hall and room number.");
      } else {
        if (d.address.length < 5 || /[<>]/.test(d.address + d.apt)) return bad(f.address, "Enter your street address.");
        if (!NAME.test(d.city)) return bad(f.city, "Enter your city or town.");
        if (!(d.state in STATES)) return bad(f.state, "Choose your state.");
        if (d.postal && !/^\d{6}$/.test(d.postal)) return bad(f.postal, "Enter a 6-digit postal code, or leave it empty.");
      }
      if (!zone || !fits(zone, d.state)) return bad(f.state, "Choose your state.");
      if (!PHONE.test(d.phone.replace(/[\s()-]/g, ""))) return bad(f.phone, "Enter a phone number we can call.");
      say("");
      try {
        if (f.remember.checked) localStorage.setItem(DKEY, JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, k === "state" ? f.state.value : v(k)]))));
        else localStorage.removeItem(DKEY);
      } catch {}
      const ref = newRef();
      if (!PAYSTACK_PUBLIC_KEY) return finish(ref, d);   // wireframe: no payment yet

      const btn = $("[data-co-pay]", co);
      btn.disabled = true; say("Opening secure payment…");
      try { await loadPaystack(); } catch { btn.disabled = false; return say("Payment couldn't load. Check your connection and try again."); }
      // each item with its price, so a changed total stands out in the Paystack dashboard
      const items = rows.map(({ p, size, n }) => `${p.name}${size ? ` (${size})` : ""} x${n} @ ${naira(p.price)} = ${naira(p.price * n)}`).join("; ");
      PaystackPop.setup({
        key: PAYSTACK_PUBLIC_KEY, email: d.email, amount: total * 100, currency: "NGN", ref,
        metadata: {
          // what the server check prices again from js/products.js (it never trusts the amount sent from here)
          order: { items: rows.map(({ id, size, n }) => [id, size, n]), zone: zone.id, state: d.state },
          custom_fields: [
            { display_name: "Name", variable_name: "name", value: d.name },
            { display_name: "Phone", variable_name: "phone", value: d.phone },
            { display_name: "Items", variable_name: "items", value: items },
            { display_name: "Items total", variable_name: "subtotal", value: naira(sub) },
            { display_name: "Delivery fee", variable_name: "delivery_fee", value: `${feeText(ship)} (${zone.label})` },
            { display_name: "Order total", variable_name: "order_total", value: naira(total) },
            { display_name: "Delivery", variable_name: "delivery", value: d.where },
          ],
        },
        callback: () => {
          say("Confirming your payment…");
          confirmPaid(ref).then((paid) => {
            btn.disabled = false;
            if (paid === "no") say(`We couldn't confirm this payment. Please contact us with your order number ${ref}.`);
            else finish(ref, d, paid);
          });
        },
        onClose: () => { btn.disabled = false; say("Payment closed. Your order is still here when you're ready."); },
      }).openIframe();
    });
    renderCheckout();
  }

  // the pop-up opens while the pointer (or keyboard focus) is on the cart icon or the pop-up itself;
  // a click on the icon goes to the cart page. Phones have no pointer, so a tap goes straight to the page.
  const pop = $("[data-bag-pop]"), bagWrap = $(".bag-wrap"), bagLink = $("[data-bag-link]");
  const onCartPage = !!$(".cart-page, .checkout");   // the cart is already on screen there
  let closeTimer = 0;
  const openBag = () => {
    clearTimeout(closeTimer);
    if (onCartPage || touch || !pop.hidden) return;
    renderCart(); pop.hidden = false; void pop.offsetWidth; pop.classList.add("is-open");
  };
  const closeBag = (now) => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      pop.classList.remove("is-open");
      setTimeout(() => { if (!pop.classList.contains("is-open")) pop.hidden = true; }, 250);
    }, now ? 0 : 220);
  };
  if (pop) {   // the checkout page has a plain cart link instead
    bagWrap.addEventListener("mouseenter", openBag);
    bagWrap.addEventListener("mouseleave", () => closeBag());
    bagWrap.addEventListener("focusin", openBag);
    // (− + × redraw the list and drop focus, so focus leaving only closes it if the pointer is elsewhere)
    bagWrap.addEventListener("focusout", (e) => { if (!bagWrap.contains(e.relatedTarget) && !bagWrap.matches(":hover")) closeBag(); });
    $("[data-bag-close]").addEventListener("click", () => { closeBag(true); bagLink.focus(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { closeBag(true); bagLink.focus(); } });
  }
  renderCart();

  // ---------- contact form: name, email, message, sent to the owner ----------
  const form = $("[data-contact]");
  const opened = Date.now();   // robots send the form within moments of the page loading; people take longer
  if (form) form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const note = $("[data-form-note]"), btn = $("button[type=submit]", form);
    const say = (msg) => (note.textContent = msg);
    $$("[aria-invalid]", form).forEach((el) => el.removeAttribute("aria-invalid"));
    const f = form.elements;   // (form.name would be the form's own name, so the fields are read from elements)
    const name = f.name.value.trim(), email = f.email.value.trim(), message = f.message.value.trim();
    const bad = (el, msg) => { el.setAttribute("aria-invalid", "true"); el.focus(); say(msg); };
    if (!name || name.length > 80 || /[<>]/.test(name)) return bad(f.name, "Please add your name.");
    if (!EMAIL.test(email) || email.length > 120) return bad(f.email, "Please add an email address we can reply to.");
    if (message.length < 5 || message.length > 3000) return bad(f.message, "Please write your message.");
    // a spam robot: it filled the hidden field (Formspree also drops these) or sent the form too fast
    if (f._gotcha.value || Date.now() - opened < 3000) { form.reset(); return say("Thanks! Your message has been sent."); }
    if (!FORM_ENDPOINT) {
      // no form service yet: open the shopper's email app with everything filled in
      const subject = encodeURIComponent(`Message from ${name} (website)`);
      const body = encodeURIComponent(`${message}\n\n${name}\n${email}`);
      location.href = `mailto:${OWNER_EMAIL}?subject=${subject}&body=${body}`;
      return say("Your email app should open with the message ready. Just press send there.");
    }
    btn.disabled = true; say("Sending…");
    try {
      const r = await fetch(FORM_ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      if (!r.ok) throw new Error(r.status);
      form.reset(); say("Thanks! Your message has been sent. We'll reply by email.");
    } catch {
      say(`Sorry, it didn't send. Please try again, or email us at ${OWNER_EMAIL}.`);
    } finally { btn.disabled = false; }
  });

  // ---------- entrance: the large picture fades in, then the pieces fade in and float up, one after another ----------
  // Each group waits for its photos, so nothing half-loaded ever shows; pieces further down do the same as they
  // scroll into view. Skipped for people who ask their device for less motion.
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const loaded = (img) => !img || img.complete ? Promise.resolve()
      : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); });
    const upTo = (ms, p) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);   // a slow photo never holds things up for long
    const settle = (el) => el.addEventListener("transitionend", function done(e) {
      if (e.target !== el || e.propertyName !== "opacity") return;
      el.removeEventListener("transitionend", done); el.classList.remove("enter", "in"); el.style.removeProperty("--d");
    });
    // the large picture starts hidden (css) and fades in every time, also when the browser already has it saved
    const heroImg = $(".hero .slide.is-on");
    let heroReady = Promise.resolve();
    if (heroImg) {
      heroReady = upTo(2500, loaded(heroImg).then(() => heroImg.decode?.().catch(() => {})))
        .then(() => new Promise((r) => requestAnimationFrame(() => { $$(".hero .slide").forEach((s) => s.classList.add("shown")); r(); })));
    }
    const items = $$(".grid .item");
    const io = new IntersectionObserver((list) => {
      const group = list.filter((x) => x.isIntersecting).map((x) => x.target);
      if (!group.length) return;
      group.forEach((el) => io.unobserve(el));
      upTo(1800, Promise.all([heroReady, ...group.map((el) => loaded($("img", el)))])).then(() => requestAnimationFrame(() => group.forEach((el, i) => {
        el.style.setProperty("--d", Math.min(i, 9) * 85 + "ms");
        el.classList.add("in"); settle(el);
      })));
    }, { rootMargin: "0px 0px -4% 0px" });
    items.forEach((el) => { el.classList.add("enter"); io.observe(el); });
  }

  // ---------- home page slideshow: the photos fade into one another ----------
  const show = $("[data-slides]");
  if (show) {
    const slides = $$(".slide", show), dots = $$("[data-dot]", show);
    let at = 0, timer = 0;
    const go = (n) => {
      at = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle("is-on", k === at));
      dots.forEach((d, k) => d.setAttribute("aria-current", String(k === at)));
    };
    // the next photo is fully loaded and decoded before it starts to fade in, so the fade never stutters
    const ready = (img) => (img.complete ? Promise.resolve() : new Promise((r) => img.addEventListener("load", r, { once: true })))
      .then(() => (img.decode ? img.decode().catch(() => {}) : null));
    const next = () => { const n = (at + 1) % slides.length; ready(slides[n]).then(() => go(n)); };
    const play = () => { clearInterval(timer); if (slides.length > 1) timer = setInterval(next, 6500); };
    const stop = () => clearInterval(timer);
    dots.forEach((d, k) => d.addEventListener("click", () => { go(k); play(); }));
    show.addEventListener("mouseenter", stop);           // holds still while you look at it
    show.addEventListener("mouseleave", play);
    show.addEventListener("focusin", stop);
    show.addEventListener("focusout", play);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : play()));
    play();
  }

  // ---------- header, phone menu, year ----------
  const head = $("[data-head]"), menu = $("[data-menu]");
  if (head) {   // not on the checkout page, which keeps only the logo and the cart
    const onScroll = () => head.classList.toggle("is-scrolled", scrollY > 8);
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    menu.addEventListener("click", () => menu.setAttribute("aria-expanded", String(head.classList.toggle("menu-open"))));
  }
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  showCount();

  // a photo's half-size copy is missing (e.g. a new photo added without one): show the full photo instead
  document.addEventListener("error", (e) => {
    const img = e.target, url = img.currentSrc || img.src || "";
    if (img.tagName !== "IMG" || !/-480\.webp$/.test(url)) return;
    img.removeAttribute("srcset");
    img.src = url.replace(/-480\.webp$/, ".webp");
  }, true);

  // ---------- faster page changes ----------
  // the moment a finger touches a link (or the pointer rests on it), the next page starts downloading,
  // so it is usually ready by the time the tap or click lands. Only this site's own pages, each once.
  const fetched = new Set([location.pathname + location.search]);
  const warm = (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || a.target || a.origin !== location.origin || !/\.html$|\/$/.test(a.pathname)) return;
    const key = a.pathname + a.search;
    if (fetched.has(key)) return;
    fetched.add(key);
    const link = document.createElement("link");
    link.rel = "prefetch"; link.href = a.href;
    document.head.append(link);
  };
  document.addEventListener("pointerover", warm, { passive: true });
  document.addEventListener("touchstart", warm, { passive: true });
  document.addEventListener("focusin", warm);
})();
