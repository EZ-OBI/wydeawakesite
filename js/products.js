/*
 Wydeawake: the clothing list, in the order it shows on the home and shop pages.
 id     short unique name (used in the cart), letters, numbers and dashes only
 name   caption under the photo, also used by search
 price  selling price in naira (the owner's real prices, set 2026-12-16)
 img    main photo, 800 x 1000 (4:5), in images/products/, as .webp (a light format), e.g. "images/products/jersey-1.webp".
        Each .webp photo also has a 480 x 600 copy named with "-480" (jersey-1-480.webp) that phones load instead.
        If that copy is missing the full photo loads, so nothing breaks; it is just slower on phones.
 img2   second photo (optional): it fades in when the pointer rests on the piece
 more   extra photos for the piece's own page, e.g. ["images/products/jersey-3.webp"]; the page shows
        4 small photos under the big one (img, img2, then these)
 guide  which size chart in SIZE_GUIDES the piece uses, e.g. "royal-polo"; its sizes become the size boxes.
        Leave it out and the page shows SIZES below and no "Size guide" link
 sizes  sizes to choose from (overrides the chart's sizes); [] = no sizes (e.g. stickers): no size boxes at all
 cycle  true: on the home and shop grids, resting the pointer on it shows every photo in turn, 3 seconds each
 page   its own page in place of product.html (the sticker pack uses stickers.html)
 details  bullet points on the piece's page, e.g. ["Screen printed", "100% cotton", "Boxy fit"]; leave it out and nothing shows
*/
const SIZES = ["S", "M", "L", "XL", "2XL"];   // sizes for any piece without its own "sizes" or size chart
// size charts (from the brand's size guide images), in inches. "Round" = measured all the way around
const SIZE_GUIDES = {
  // black royal polo and white royal polo (the same chart)
  "royal-polo": {
    sizes: ["S", "M", "L", "XL", "2XL"],
    rows: [
      ["Length",            22,   22,   23,   24,   24],
      ["Body (round)",      36,   37,   38,   39,   39],
      ["Sleeve",             6,    7,    8,  8.5,    9],
      ["Arm (round)",     11.5, 12.5, 13.5,   14, 14.5],
      ["Arm band (round)",  11,   12, 12.5, 13.5,   14],
      ["Armhole (round)",   16,   17, 17.5,   18,   19],
      ["Shoulder",          18,   19,   19,   19,   20],
    ],
  },
  // the pink regal bloom polo
  "regal-bloom-polo": {
    sizes: ["S", "M", "L", "XL", "2XL"],
    rows: [
      ["Length",            20,   21,   21,   22,   22],
      ["Bust (round)",      32,   34,   36,   39,   42],
      ["Sleeve",             6,    6,  6.5,  6.5,    7],
      ["Arm (round)",       10,   10, 10.5,   11,   11],
      ["Arm band (round)",   9,    9,  9.5,   10,   10],
      ["Armhole (round)",   13, 13.5, 13.5,   14, 14.5],
      ["Waist (round)",     28,   30,   32,   35,   38],
      ["Shoulder",          15,   15, 15.5,   16, 16.5],
    ],
  },
};
const PRODUCTS = [
  { id: "see-no-evil-longsleeve", name: "See no evil longsleeve", price: 39000,
    img: "images/products/see-no-evil-longsleeve-1.webp", img2: "images/products/see-no-evil-longsleeve-2.webp",
    more: ["images/products/see-no-evil-longsleeve-3.webp", "images/products/see-no-evil-longsleeve-4.webp"] },
  { id: "regal-bloom-polo-black", name: "Black royal polo", price: 40000, guide: "royal-polo",
    img: "images/products/regal-bloom-polo-black-1.webp", img2: "images/products/regal-bloom-polo-black-2.webp",
    more: ["images/products/regal-bloom-polo-black-3.webp"] },
  { id: "femme-fatale-baby-tee", name: "Femme fatale baby tee", price: 20000, sizes: ["XS", "S", "M", "L", "XL", "2XL"],
    img: "images/products/femme-fatale-baby-tee-1.webp", img2: "images/products/femme-fatale-baby-tee-3.webp",
    more: ["images/products/femme-fatale-baby-tee-2.webp"] },
  { id: "regal-bloom-polo-white", name: "White royal polo", price: 40000, guide: "royal-polo",
    img: "images/products/regal-bloom-polo-white-1.webp", img2: "images/products/regal-bloom-polo-white-2.webp",
    more: ["images/products/regal-bloom-polo-white-3.webp", "images/products/regal-bloom-polo-white-4.webp"] },
  { id: "regal-bloom-polo-pink", name: "Regal bloom polo", price: 23000, guide: "regal-bloom-polo", sizes: ["XS", "S", "M", "L", "XL", "2XL"],   // XS has no line in the size chart yet
    img: "images/products/regal-bloom-polo-pink-1.webp", img2: "images/products/regal-bloom-polo-pink-2.webp",
    more: ["images/products/regal-bloom-polo-pink-3.webp", "images/products/regal-bloom-polo-pink-4.webp"] },
  { id: "dont-snooze-tee", name: "Don't snooze tee", price: 25000,
    img: "images/products/dont-snooze-tee-1.webp", img2: "images/products/dont-snooze-tee-2.webp" },
  { id: "membaz-only-sleeveless", name: "Membaz only sleeveless", price: 30000,
    img: "images/products/membaz-only-sleeveless-1.webp", img2: "images/products/membaz-only-sleeveless-2.webp",
    more: ["images/products/membaz-only-sleeveless-3.webp", "images/products/membaz-only-sleeveless-4.webp"] },
  { id: "2swag4ever-sleeveless", name: '"2swag4ever" sleeveless', price: 25000,
    img: "images/products/2swag4ever-sleeveless-1.webp" },
  { id: "are-you-awake-tee", name: "Are you awake tee", price: 25000,
    img: "images/products/are-you-awake-tee-2.webp", img2: "images/products/are-you-awake-tee-1.webp",
    more: ["images/products/are-you-awake-tee-3.webp", "images/products/are-you-awake-tee-4.webp"] },
  { id: "wydeawake-flag-tee", name: '"Rep the flag" tee', price: 27000,
    img: "images/products/wydeawake-flag-tee-1.webp", img2: "images/products/wydeawake-flag-tee-2.webp",
    more: ["images/products/wydeawake-flag-tee-3.webp", "images/products/wydeawake-flag-tee-4.webp"] },
  { id: "2-in-1-tee", name: "2-in-1 tee", price: 33000,
    img: "images/products/2-in-1-tee-1.webp", img2: "images/products/2-in-1-tee-2.webp",
    more: ["images/products/2-in-1-tee-3.webp", "images/products/2-in-1-tee-4.webp"] },
  { id: "jersey", name: "Wyde Awake jersey", price: 27000,
    img: "images/products/jersey-1.webp", img2: "images/products/jersey-2.webp",
    more: ["images/products/jersey-3.webp"] },
  { id: "wyde-x-pollo-sticker-pack", name: "Wyde x Pollo sticker pack", price: 9000, sizes: [], page: "stickers.html", cycle: true, at: [226, 280, 493, 613],
    img: "images/products/sticker-pack-1.webp", img2: "images/products/sticker-pack-2.webp",
    more: ["images/products/sticker-pack-3.webp", "images/products/sticker-pack-4.webp", "images/products/sticker-pack-5.webp", "images/products/sticker-pack-6.webp"],
    details: ["[How many stickers]", "[Sticker size and finish]"] },
];

// the stickers sold one at a time on stickers.html (the whole pack is the last piece above).
// THE NAMES AND PRICES ARE PLACEHOLDERS: put in the real ones
// The sticker page's animation is drawn on a 720 x 720 square:
// art: the cut-out picture that flies out of the pack
// fly: where it lands, [centre x, centre y, width, turn in degrees (clockwise)]
// at:  the box around it when it has landed, [left, top, right, bottom]. Pointing there shows the name and price
const STICKERS = [
  { id: "sticker-hooper",    name: "Hooper sticker",      price: 1500, img: "images/products/sticker-pack-2.webp", art: "images/stickers/hooper.webp",    fly: [584.5, 207.5, 168.9, 4],  at: [500, 119, 669, 296] },
  { id: "sticker-block-kid", name: "Block kid sticker",   price: 1500, img: "images/products/sticker-pack-3.webp", art: "images/stickers/block-kid.webp", fly: [87, 450, 102.2, -8],     at: [36, 366, 160, 532] },
  { id: "sticker-skater",    name: "Skater sticker",      price: 1500, img: "images/products/sticker-pack-4.webp", art: "images/stickers/skater.webp",    fly: [360, 150.5, 169.6, 0],    at: [276, 74, 443, 226] },
  { id: "sticker-red-mask",  name: "Red mask sticker",    price: 1500, img: "images/products/sticker-pack-5.webp", art: "images/stickers/red-mask.webp",  fly: [638.5, 450, 132.1, 8],    at: [573, 365, 702, 534] },
  { id: "sticker-lounge",    name: "Lounge girl sticker", price: 1500, img: "images/products/sticker-pack-6.webp", art: "images/stickers/lounge.webp",    fly: [138, 206, 169.5, -4],     at: [54, 130, 222, 280] },
];
STICKERS.forEach((s) => (s.page = "stickers.html"));

// DELIVERY: the areas shown at checkout (in this order), each with its fee in naira. There is no pickup.
//   states     the area is only for an address in one of these states
//   notStates  the area is for any state except these
//   place      a single place inside a state (not the whole state): the shopper has to pick it themselves
// Kept here with the prices so the payment check on the server (netlify/) reads the same numbers as the shop.
const DELIVERY = [
  { id: "cu",      label: "COVENANT UNIVERSITY", fee: 0,    states: ["Ogun"], place: true },
  { id: "lagos",   label: "LAGOS",               fee: 5000, states: ["Lagos"] },
  { id: "outside", label: "OUTSIDE LAGOS",       fee: 8000, notStates: ["Lagos"] },
];

// Leave this line as it is: it hands these same lists to the payment check on the server when the site is deployed
// (netlify/lib/order.mjs reads them as data, never over the internet). Browsers skip it.
if (typeof module === "object" && module && module.exports) module.exports = { PRODUCTS, STICKERS, SIZES, SIZE_GUIDES, DELIVERY };
