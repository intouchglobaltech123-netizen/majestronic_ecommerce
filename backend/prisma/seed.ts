// Loads prisma/data/catalog.json into the database and creates the first admin account.
//   npm run db:seed
// Safe to re-run: products are upserted by id, so prices/stock edited in the admin panel
// are NOT overwritten (only missing products are created) unless SEED_OVERWRITE=1.
import "dotenv/config";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

type Catalog = {
  categories: { name: string; slug: string; sortOrder: number }[];
  collections: { title: string; slug: string; sortOrder: number; image: string | null; productIds: number[] }[];
  products: {
    id: number; slug: string; name: string; displayName: string | null; summary: string; description: string;
    details: unknown; brand: string | null; category: string; price: number; mrp: number | null;
    inStock: boolean; images: string[]; featured: number | null;
  }[];
};

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const overwrite = process.env.SEED_OVERWRITE === "1";
// The old site only knew "in stock" / "sold out". Real counts must be entered in the admin panel.
const DEFAULT_STOCK = Number(process.env.SEED_DEFAULT_STOCK ?? 20);

async function main() {
  const data: Catalog = JSON.parse(readFileSync("prisma/data/catalog.json", "utf8"));

  const catId = new Map<string, number>();
  for (const c of data.categories) {
    const row = await db.category.upsert({ where: { slug: c.slug }, update: { name: c.name, sortOrder: c.sortOrder }, create: c });
    catId.set(c.name, row.id);
  }

  let created = 0;
  for (const p of data.products) {
    const fields = {
      slug: p.slug, name: p.name, displayName: p.displayName, summary: p.summary, description: p.description,
      details: p.details ?? undefined, brand: p.brand, categoryId: catId.get(p.category)!,
      price: p.price, mrp: p.mrp, images: p.images, featured: p.featured,
    };
    const exists = await db.product.findUnique({ where: { id: p.id }, select: { id: true } });
    if (!exists) {
      await db.product.create({ data: { id: p.id, ...fields, stock: p.inStock ? DEFAULT_STOCK : 0 } });
      created++;
    } else if (overwrite) {
      await db.product.update({ where: { id: p.id }, data: fields });
    }
  }
  // Explicit ids were inserted, so move the id sequence past them for products added later.
  await db.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"Product"','id'), (SELECT MAX(id) FROM "Product"))`);

  for (const c of data.collections) {
    const { productIds, ...fields } = c;
    const col = await db.collection.upsert({ where: { slug: c.slug }, update: fields, create: fields });
    await db.productCollection.createMany({
      data: productIds.map((productId) => ({ productId, collectionId: col.id })),
      skipDuplicates: true,
    });
  }

  const adminPhone = process.env.ADMIN_PHONE;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminPhone && adminPassword) {
    await db.user.upsert({
      where: { phone: adminPhone },
      update: { role: "ADMIN" },
      create: { name: "Admin", phone: adminPhone, passwordHash: await bcrypt.hash(adminPassword, 12), role: "ADMIN" },
    });
    console.log(`admin account ready for phone ${adminPhone}`);
  } else if (adminPhone) {
    // No password given: make an account that already signed up on the site an admin.
    const { count } = await db.user.updateMany({ where: { phone: adminPhone }, data: { role: "ADMIN" } });
    console.log(count ? "ADMIN_PHONE account is an admin" : "ADMIN_PHONE has not signed up yet: no admin account");
  } else {
    console.log("ADMIN_PHONE not set: no admin account created");
  }

  console.log(`categories ${data.categories.length}, products created ${created}/${data.products.length}, collections ${data.collections.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
