# Majestronicz store – how to manage content

The site has **no admin panel or database yet**. Everything lives in files in this repo, and every
change goes live when the files are uploaded to GitHub (`main`) and Vercel rebuilds (about 1 minute).

| What | Where |
|---|---|
| Products (name, category, price, MRP, image, stock) | the `P` list in `public/store.js` (generated from `store.html`) and `lib/products.ts` |
| Full product descriptions | `public/desc.json` – `{ "<product id>": "text" }` |
| Extra product content (text, images, videos) | `public/content.json` – see below |
| Collections / categories | the `COL` object in `public/store.js` |
| Blog posts | the `BLOG` list in `public/store.js` |
| Shipping charges and COD rules | the `SHIP` object in `public/store.js` |

## Extra product content (`public/content.json`)

Key = product id (the number in the product URL, e.g. `#product-1015`). Value = blocks.
On the product page, text and heading blocks are added to the **Description** tab, images to the
**Images** tab and videos to the **Videos** tab. The **Specification** tab is built automatically from
`Label: value` lines in the product description.

```json
{
  "1015": [
    { "type": "heading", "value": "Pinout" },
    { "type": "text", "value": "The UNO SMD has 14 digital pins and 6 analog inputs." },
    { "type": "image", "src": "/p/uno-pinout.webp", "alt": "Arduino UNO SMD pinout" },
    { "type": "video", "youtube": "VIDEO_ID", "title": "Getting started" },
    { "type": "video", "src": "/videos/uno-demo.mp4" }
  ]
}
```

Put images and videos in `public/` (e.g. `public/p/`) and refer to them with a leading `/`.

## Shipping (`SHIP` in store.js)

```js
const SHIP={
  freeAbove:999,               // order value for free shipping
  freeStates:['Tamil Nadu'],   // states that get free shipping above freeAbove
  freeNeedsPrepaid:true,       // free shipping only for UPI / prepaid orders
  stateRates:{'Tamil Nadu':49},// charge per state
  defaultRate:79,              // charge for all other states
  pinRates:{},                 // charge for a pincode, e.g. {'638001':0}
  codStates:'all',             // 'all' or a list, e.g. ['Tamil Nadu','Kerala']
  codBlockedPins:[]            // pincodes where COD is not offered
};
```
Order of checks: free-shipping rule → pincode rate → state rate → default rate.
At checkout, Cash on Delivery is disabled automatically where `codStates` / `codBlockedPins` don't allow it.
