# Wydeawake: keeping the shop safe

This guide is for the shop's owner. Part 3 is for whoever puts the site online.

## 1. Before you send any order

Do these checks for every order, before anything leaves the shop.

1. **Read the order email, but don't trust it on its own.** Once the payment check is set up (part 3), every payment sends you an email. It tells you an order came in; it is **not proof of payment**, because anyone can send an email that looks exactly like it.
   - **"Paid order WA-…"**: the server saw the full, correct price in Paystack. Still do step 2 before you pack it.
   - **"CHECK order WA-…"**: do NOT send it yet. Either the amount paid doesn't match the prices, the order looks wrong, or the address doesn't match the delivery area that was charged (for example free COVENANT UNIVERSITY delivery with an address somewhere else). Look it up in Paystack, and contact the shopper if needed.
2. **Open the payment in the Paystack dashboard** (Transactions, search the order number) and check that:
   - the status is **Success** (not Pending, Failed or Abandoned);
   - **Order total** in the order details equals the amount Paystack received. Each item is listed with its price (for example "x1 @ ₦23,000"), so a changed total is easy to spot;
   - the **delivery address is in the area the delivery fee was charged for**. The email shows it as "Delivery fee: ₦5,000, charged for LAGOS". The areas are COVENANT UNIVERSITY (free), LAGOS (₦5,000) and OUTSIDE LAGOS (₦8,000). A Kano address with the LAGOS fee, or an address outside Covenant University with the free delivery, means the shopper underpaid for delivery;
   - the money shows in your balance or in the next settlement.
   **If an order email has no matching payment in Paystack, it is fake. Don't send anything.**
3. **Never trust a screenshot, a forwarded receipt or a "debit alert"** from a shopper. Only Paystack's own dashboard counts.
4. **Match the order number.** The shopper's thank-you screen shows an order number like **WA-R8Q2H6KM**. It is the payment's *Reference* in Paystack.
5. **Be careful with refunds.** Refund only through Paystack, and only to the card or account that paid. Never send money to a different account a shopper gives you.

## 2. Turn on two-step sign-in (2FA) everywhere

With two-step sign-in, a stolen password is not enough to get in: a code from your phone is also needed. Turn it on for each of these accounts. Use an authenticator app such as Google Authenticator or Microsoft Authenticator rather than text messages.

- [ ] **Paystack**: Settings > Preferences (or your profile) > Two-factor authentication. This account holds your money, so do it first.
- [ ] **The email address that Paystack, Netlify and the domain use.** Whoever controls this email can reset every other password. Gmail: myaccount.google.com > Security > 2-Step Verification.
- [ ] **Netlify** (where the site lives): User settings > Security > Two-factor authentication.
- [ ] **The domain registrar** (where wydeawake's web address was bought): turn on 2FA and the domain lock / transfer lock.
- [ ] **Formspree**, if it is used for the contact form and order emails.
- [ ] **Instagram, TikTok, X and WhatsApp**: shoppers trust these accounts, so take them back quickly if they're hacked.

Also:
- give every account a different, long password, kept in a password manager;
- keep the backup codes each site gives you somewhere safe, offline.

## 3. Setting up the payment check (for the person who puts the site online)

How it works:
- The shopper's browser tells Paystack what to charge, and a browser can be tampered with.
- So the server asks Paystack what was really paid, works out the real price again from `js/products.js`, and compares the two.

### Steps

1. **Put the site on Netlify.** In Netlify: Add new project > Import an existing project > GitHub > `wydeawakesite`. It reads its settings from `netlify.toml`, so leave the build settings empty. (The Netlify CLI, `netlify deploy --prod`, works too. A drag-and-drop deploy does not include the `netlify/functions` folder.)
   - **Every push to the `main` branch publishes the site again.** On Netlify's free plan that costs 15 of the month's 300 credits, and the site goes offline if the credits run out, so push changes in batches. Watch the usage under Project configuration > Usage.
   - **The payment check only runs on Netlify.** On GitHub Pages or any other plain host there is no check, no order emails, and the owner-only files (this guide, `netlify/`) are public. Don't put the Paystack key in `js/main.js` until the site is on Netlify.
   - **Once the Netlify site works, turn GitHub Pages off** (GitHub > the repo > Settings > Pages > Unpublish site, or set Source to None), so there's only one shop online.
   - **Keep only the site's own files in this folder.** The CLI uploads everything in it (photos, drafts and edits included), even what git leaves out. Keep work files somewhere else.
2. **Add the keys.** In Netlify, go to Site configuration > Environment variables and add:
   - `PAYSTACK_SECRET_KEY`: the **secret** key from Paystack (Settings > API Keys & Webhooks). Use `sk_test_…` first.
   - `ORDER_FORM_ENDPOINT` (optional, recommended): the address of a Formspree form, e.g. `https://formspree.io/f/abcdwxyz`. The order emails in part 1 arrive through it.
     - Make a **separate form just for orders**. Never use the contact form's address, which anyone can read in `js/main.js`, and don't share this one.
     - Formspree's free plan has a monthly limit. If an order email can't be sent, Paystack shows the failed webhook under Settings > API Keys & Webhooks, and Netlify's function log shows "order email not sent". The payment itself is still in Paystack.
3. **Add the public key.** Put the Paystack **public** key (`pk_test_…`) in `js/main.js` (`PAYSTACK_PUBLIC_KEY`).
4. **Add the webhook.** In Paystack, go to Settings > API Keys & Webhooks > Test Webhook URL and enter:
   `https://<the site's address>/.netlify/functions/paystack-webhook`
5. **Test the whole flow.** Buy something with Paystack's test card. You should see:
   - the thank-you screen;
   - a "Paid order" email;
   - a line in Netlify's function log.
6. **Go live.** Swap in the live keys:
   - `pk_live_…` in `js/main.js`;
   - `sk_live_…` in Netlify;
   - the **Live** Webhook URL in Paystack.

### Rules for the keys

- **The secret key (`sk_…`) never goes in any file of the site, a chat, an email or a screenshot.** It belongs only in Netlify's environment variables.
- If it ever leaks, reset it in Paystack straight away (Settings > API Keys & Webhooks > Generate new secret key) and paste the new one into Netlify.
- The public key (`pk_…`) is meant to be seen, so it is safe in `js/main.js`.

### Prices and delivery fees

- Both live in `js/products.js`, and the server reads that same file when the site is deployed.
- After a change, push it to GitHub; Netlify publishes it again and the check uses the new numbers straight away.
- Leave the last line of `js/products.js` (the one starting `if (typeof module`) as it is: it is how the server reads the prices.

### Secure connection (HTTPS)

- Netlify gives the site a free HTTPS certificate. Under Domain management > HTTPS, check it's active.
- If the domain goes through Cloudflare, turn on **Always Use HTTPS** there too.
- Every page already asks the browser to load everything over HTTPS.
