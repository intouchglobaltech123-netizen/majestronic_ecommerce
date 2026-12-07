import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ApiError, publicApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { onSale, pctOff, rs } from "@/lib/money";
import { BRAND, waLink } from "@/lib/brand";
import { ProductCard } from "@/components/product/ProductCard";
import { Gallery, ProductBuy } from "@/components/product/ProductBuy";
import { Description, KitDetails } from "@/components/product/Description";

export const revalidate = 600;
export const dynamicParams = true;
export async function generateStaticParams() {
  return []; // pages are built on first visit, then cached
}

// URL format kept from the old site: /product/12-product-name-slug
async function load(param: string) {
  const id = parseInt(param, 10);
  if (!Number.isInteger(id) || String(id) !== param.split("-")[0]) return null;
  try {
    return await publicApi<Product>(`/catalog/products/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: "Product not found" };
  const desc = p.summary.slice(0, 160);
  return {
    title: p.name,
    description: desc,
    alternates: { canonical: p.href },
    openGraph: { type: "website", title: p.name, description: desc, url: p.href, images: p.images.slice(0, 1) },
  };
}

const COL_OF: Record<string, string> = { "kids-diy-kits": "Kids DIY Kits", "diy-robotic-kits": "DIY Robotic Kits" };

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();
  if (`/product/${slug}` !== p.href) permanentRedirect(p.href);

  const sale = onSale(p);
  const rel = p.related;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: p.images.map((u) => BRAND.site + u),
    description: p.summary,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: (p.price / 100).toFixed(2),
      availability: p.out ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: BRAND.site + p.href,
    },
  };

  return (
    <div className="page light" data-page="product">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb" id="pdCrumbs">
          <Link href="/">Home</Link><span>/</span>
          <Link href={`/category/${p.category.slug}`}>{COL_OF[p.category.slug] ?? p.category.name}</Link><span>/</span>
          <b>{p.name}</b>
        </nav>
        <div className="pd">
          <Gallery
            images={p.images.length ? p.images : ["/logo-mark.png"]}
            name={p.name}
            badge={p.out ? <span className="tag" style={{ background: "#2a2740" }}>Sold out</span> : sale ? <span className="tag">Sale</span> : null}
          />
          <div className="pdinfo">
            <p className="pdvendor" id="pdVendor">{p.brand || p.category.name}</p>
            <h1 id="pdName">{p.name}</h1>
            <div className="pdprice" id="pdPrice">
              {sale ? (
                <>
                  <span className="now">{rs(p.price)}</span><s>{rs(p.mrp!)}</s><span className="tag">Sale</span>
                  <span className="save">You save {rs(p.mrp! - p.price)} ({pctOff(p)}%)</span>
                </>
              ) : (
                <span className="now reg">{rs(p.price)}</span>
              )}
            </div>
            <p className="pdtax">Tax included. <Link href="/policies/shipping">Shipping</Link> calculated at checkout.</p>
            <p className={"stock" + (p.out ? " out" : "")} id="pdStock">
              {p.out ? "Sold out. Message us to check when it is back." : p.stock <= 5 ? `Only ${p.stock} left, ready to ship in 24 to 48 hours` : "In stock, ready to ship in 24 to 48 hours"}
            </p>
            <ProductBuy id={p.id} name={p.name} out={p.out} img={p.images[0] ?? "/logo-mark.png"} price={p.price} />
            <ul className="pdtrust">
              <li><b>Ships in 24–48 h</b><span>Tracking on WhatsApp</span></li>
              <li><b>Cash on Delivery</b><span>Across India</span></li>
              <li><b>Genuine parts</b><span>Tested before dispatch</span></li>
            </ul>
            <div className="pddesc" id="pdDesc">
              {p.details ? (
                <KitDetails d={p.details} />
              ) : (
                <>
                  <div id="pdFull"><Description text={p.description} name={p.name} /></div>
                  <table>
                    <tbody>
                      <tr><td>Category</td><td>{p.category.name}</td></tr>
                      {p.brand && <tr><td>Brand</td><td>{p.brand}</td></tr>}
                      <tr><td>Availability</td><td>{p.out ? "Sold out" : "In stock"}</td></tr>
                    </tbody>
                  </table>
                </>
              )}
            </div>
            <div className="pdacc" id="pdAcc">
              <details><summary>Shipping</summary><div className="ab">
                <p>Prepaid orders are dispatched within 24 to 48 hours, excluding Sundays and public holidays.</p>
                <p>Tamil Nadu: 2 to 3 working days prepaid. Other states: 3 to 5 working days prepaid. Cash on Delivery: 10 to 15 working days.</p>
                <p>Free shipping across Tamil Nadu on prepaid orders of ₹999 or more. <Link href="/policies/shipping">Shipping policy</Link></p>
              </div></details>
              <details><summary>Returns and refunds</summary><div className="ab">
                <p>Report a damaged, defective, incomplete or wrong item within 2 days of delivery, with photos and an unboxing video where possible. <Link href="/policies/refund">Refund policy</Link></p>
              </div></details>
              <details><summary>Cash on Delivery</summary><div className="ab"><p>Available across India. Every COD order is confirmed by phone before dispatch.</p></div></details>
              <details><summary>Need help with this product?</summary><div className="ab">
                <p>Call or WhatsApp <a href={waLink(`Hi Majestronicz, I have a question about ${p.name}`)} target="_blank" rel="noopener">{BRAND.phone}</a>, Monday to Saturday, 10 AM to 8 PM.</p>
              </div></details>
            </div>
          </div>
        </div>
        <section className="related" aria-labelledby="relT">
          <h2 id="relT">You may also like</h2>
          <div className="cgrid4" id="related">{rel.map((x, i) => <ProductCard key={x.id} p={x} i={i} />)}</div>
        </section>
      </div>
    </div>
  );
}
