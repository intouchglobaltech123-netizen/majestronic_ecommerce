// One-time export of the old storefront's catalog (public/store.js + public/desc.json)
// into backend/prisma/data/catalog.json, which the seed script loads into the database.
//
//   git show suve:public/store.js > /tmp/store.js && git show suve:public/desc.json > /tmp/desc.json
//   node scripts/export-legacy.mjs /tmp/store.js /tmp/desc.json
//
// It evaluates only the pure data/helper parts of store.js (no DOM code), so collections
// are computed with exactly the same rules the old site used.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import vm from "node:vm";

const storePath = process.argv[2] ?? "public/store.js";
const descPath = process.argv[3] ?? "public/desc.json";
const lines = readFileSync(storePath, "utf8").split("\n");
const fullDesc = JSON.parse(readFileSync(descPath, "utf8"));

const at = (re) => {
  const i = lines.findIndex((l) => re.test(l));
  if (i < 0) throw new Error(`marker not found in store.js: ${re}`);
  return i;
};
const take = (from, to) => lines.slice(from, to).join("\n");

const src = [
  lines[at(/^const slug=/)],
  lines[at(/^const P=\[/)],
  // helpers: pct ... brandOf (pure functions)
  take(at(/^const pct=/), at(/^const IC_HEART=/)),
  // kit details, collections, featured list
  take(at(/^const DET=\{/), at(/^\/\* All Categories menu/)),
  lines[at(/^const FEAT_NAMES=/)],
  // home page tile photo picker (HQ / PREF / catPic), same order as the old home grid
  lines[at(/^ const HQ=new Set/)],
  lines[at(/^ const PREF=/)],
  lines[at(/^ const catPic=/)],
  `const PICS=COLLS.map(catPic);`,
  `globalThis.OUT={P,DET,COLLS,FEAT_NAMES,brandOf,PICS};`,
].join("\n");

const ctx = {};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const { P, DET, COLLS, FEAT_NAMES, brandOf, PICS } = ctx.OUT;

if (P.length !== fullDesc.length) throw new Error(`P has ${P.length} products but desc.json has ${fullDesc.length}`);

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const categories = [...new Set(P.map((p) => p.cat))].map((name, i) => ({ name, slug: slugify(name), sortOrder: i }));

// Cover image for each collection: the photo the old home page picked for it
const collections = COLLS.map((c, i) => {
  const members = P.filter(c.test);
  return {
    title: c.title,
    slug: slugify(c.title),
    sortOrder: i,
    image: PICS[i] ? "/" + PICS[i] : null,
    productIds: members.map((p) => p.id),
  };
});

const products = P.map((p) => ({
  id: p.id,
  slug: slugify(p.name),
  name: p.name,
  displayName: p.dn && p.dn !== p.name ? p.dn : null,
  summary: p.desc,
  description: fullDesc[p.id] || p.desc,
  details: DET[p.dn || p.name] ?? DET[p.name] ?? null,
  brand: brandOf(p) || null,
  category: p.cat,
  price: Math.round(p.price * 100),
  mrp: p.mrp && p.mrp > p.price ? Math.round(p.mrp * 100) : null,
  inStock: !p.out,
  images: [p.img, p.img2].filter(Boolean).map((x) => "/" + x),
  featured: (() => {
    const i = FEAT_NAMES.indexOf(p.dn || p.name);
    return i < 0 ? null : i;
  })(),
}));

mkdirSync("backend/prisma/data", { recursive: true });
writeFileSync("backend/prisma/data/catalog.json", JSON.stringify({ categories, collections, products }, null, 1));
console.log(
  `exported ${products.length} products, ${categories.length} categories, ${collections.length} collections, ` +
    `${products.filter((p) => p.details).length} with kit details, ${products.filter((p) => p.brand).length} with brand`,
);
