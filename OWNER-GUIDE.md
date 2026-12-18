# Wydeawake: keeping the shop safe

This guide is for the shop's owner. Part 3 is for whoever puts the site online.

## 1. Before you send any order

Do these checks for every order, before anything leaves the shop.

1. **Look for the order email.** Once the payment check is set up (part 3), every payment sends you an email:
   - **"Paid order WA-…"** means Paystack took the full, correct price. You can pack it.
   - **"CHECK order WA-…"** means do NOT send it yet. The amount paid doesn't match the prices, or the order looks wrong. Look it up in Paystack, and contact the shopper if needed.
2. **Open the payment in the Paystack dashboard** (Transactions) and check that:
   - the status is **Success** (not Pending, Failed or Abandoned);
   - **Order total** in the order details equals the amount Paystack received. Each item is listed with its price (for example "x1 @ ₦23,000"), so a changed total is easy to spot;
   - the money shows in your balance or in the next settlement.
3. **Never trust a screenshot, a forwarded receipt or a "debit alert"** from a shopper. Only Paystack's own dashboard counts.
4. **Match the order number.** The shopper's thank-you screen shows an order number like **WA-R8Q2H6**. It is the payment's *Reference* in Paystack.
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

1. **Put the site on Netlify.** Use the Netlify CLI (`netlify deploy --prod`) or link a GitHub repo. A drag-and-drop deploy does not include the `netlify/functions` folder.
2. **Add the keys.** In Netlify, go to Site configuration > Environment variables and add:
   - `PAYSTACK_SECRET_KEY`: the **secret** key from Paystack (Settings > API Keys & Webhooks). Use `sk_test_…` first.
   - `ORDER_FORM_ENDPOINT` (optional, recommended): the address of a Formspree form, e.g. `https://formspree.io/f/abcdwxyz`. The order emails in part 1 arrive through it.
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

- Both live in `js/products.js`, and the server reads that same file.
- After a change, redeploy the site; the check uses the new numbers straight away.

### Secure connection (HTTPS)

- Netlify gives the site a free HTTPS certificate. Under Domain management > HTTPS, check it's active.
- If the domain goes through Cloudflare, turn on **Always Use HTTPS** there too.
- Every page already asks the browser to load everything over HTTPS.
