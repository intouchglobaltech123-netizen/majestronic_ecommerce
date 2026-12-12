import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ApiError, publicApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { onSale, pctOff, rs } from "@/lib/money";
import { BRAND, waLink } from "@/lib/brand";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductBuy } from "@/components/product/ProductBuy";
import { Gallery, Video } from "@/components/product/ProductMedia";
import { ProductTabs, type Tab } from "@/components/product/ProductTabs";
import { Overview, SpecTable } from "@/components/product/Description";
import { fromDetails, parseDescription, type Spec } from "@/lib/description";
import "../product.css";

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
    const p = await publicApi<Product>(`/catalog/products/${id}`);
    // A cached response (or a backend not updated yet) may not have the media fields.
    return { ...p, videos: p.videos ?? [], documents: p.documents ?? [] };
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
  const images = p.images.length ? p.images : ["/logo-mark.png"];
  const d = p.details ? fromDetails(p.details) : parseDescription(p.description, p.name);
  const has = (k: string) => d.specs.some(([x]) => x.toLowerCase() === k);
  const specs: Spec[] = [
    ...d.specs,
    ...(p.brand && !has("brand") ? [["Brand", p.brand] as Spec] : []),
    ...(has("category") ? [] : [["Category", p.category.name] as Spec]),
  ];
  const ask = (what: string) => waLink(`Hi Majestronicz, ${what} ${p.name}`);

  const tabs: Tab[] = [
    { id: "description", label: "Description", body: <Overview d={d} name={p.name} /> },
    { id: "specifications", label: "Specifications", body: <div className="px-specs"><SpecTable rows={specs} /></div> },
    {
      id: "images", label: "Images", count: images.length,
      body: (
        <div className="px-photos">
          {images.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener" aria-label={`Open photo ${i + 1} full size`}><img src={u} alt={`${p.name}, photo ${i + 1}`} loading="lazy" /></a>)}
        </div>
      ),
    },
    {
      id: "videos", label: "Videos", count: p.videos.length,
      body: p.videos.length ? (
        <div className="px-videos">{p.videos.map((u, i) => <Video key={u} url={u} title={`${p.name}, video ${i + 1}`} />)}</div>
      ) : (
        <p className="px-empty">No video for this product yet. <a href={ask("could you send me a video of")} target="_blank" rel="noopener">Ask for one on WhatsApp</a></p>
      ),
    },
    ...(p.documents.length ? [{
      id: "documents", label: "Documents", count: p.documents.length,
      body: <ul className="px-docs">{p.documents.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener">{x.title}</a></li>)}</ul>,
    }] : []),
    {
      id: "shipping", label: "Shipping & returns",
      body: (
        <div className="px-ship">
          <section><h3>Shipping</h3>
            <p>Prepaid orders are dispatched within 24 to 48 hours, excluding Sundays and public holidays.</p>
            <p>Tamil Nadu: 2 to 3 working days prepaid. Other states: 3 to 5 working days prepaid. Cash on Delivery: 10 to 15 working days.</p>
            <p>Free shipping across Tamil Nadu on prepaid orders of ₹999 or more. <Link href="/policies/shipping">Shipping policy</Link></p>
          </section>
          <section><h3>Returns and refunds</h3>
            <p>Report a damaged, defective, incomplete or wrong item within 2 days of delivery, with photos and an unboxing video where possible. <Link href="/policies/refund">Refund policy</Link></p>
          </section>
          <section><h3>Cash on Delivery</h3><p>Available across India. Every COD order is confirmed by phone before dispatch.</p></section>
          <section><h3>Need help?</h3>
            <p>Call or WhatsApp <a href={ask("I have a question about")} target="_blank" rel="noopener">{BRAND.phone}</a>, Monday to Saturday, 10 AM to 8 PM.</p>
          </section>
        </div>
      ),
    },
  ];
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
      <div className="px-wide pagepad">
        <nav className="crumbs" aria-label="Breadcrumb" id="pdCrumbs">
          <Link href="/">Home</Link><span>/</span>
          <Link href={`/category/${p.category.slug}`}>{COL_OF[p.category.slug] ?? p.category.name}</Link><span>/</span>
          <b>{p.name}</b>
        </nav>
        <div className="px-top">
          <Gallery images={images} videos={p.videos} name={p.name} badge={p.out ? <span className="px-badge out">Sold out</span> : sale ? <span className="px-badge">−{pctOff(p)}%</span> : null} />
          <div className="px-buy">
            <p className="px-brand">{p.brand || p.category.name}</p>
            <h1>{p.name}</h1>
            <div className="px-price">
              {sale && <span className="px-lbl">Sale price</span>}
              <div className="px-now">
                <strong>{rs(p.price)}</strong>
                {sale && <><span className="px-was">MRP <s>{rs(p.mrp!)}</s></span><span className="px-off">{pctOff(p)}% off</span></>}
              </div>
              <p>{sale && <b>You save {rs(p.mrp! - p.price)}. </b>}Tax included. <Link href="/policies/shipping">Shipping</Link> calculated at checkout.</p>
            </div>
            <p className={"px-stock" + (p.out ? " out" : "")}>
              {p.out ? "Sold out. Message us to check when it is back." : p.stock <= 5 ? `Only ${p.stock} left, ready to ship in 24 to 48 hours` : "In stock, ready to ship in 24 to 48 hours"}
            </p>
            {d.highlights.length > 0 && (
              <div className="px-high">
                <ul>{d.highlights.map((x) => <li key={x}>{x}</li>)}</ul>
                <a href="#specifications">See all specifications</a>
              </div>
            )}
            <ProductBuy id={p.id} name={p.name} out={p.out} img={images[0]} price={p.price} />
            <ul className="pdtrust">
              <li><b>Ships in 24–48 h</b><span>Tracking on WhatsApp</span></li>
              <li><b>Cash on Delivery</b><span>Across India</span></li>
              <li><b>Genuine parts</b><span>Tested before dispatch</span></li>
            </ul>
          </div>
        </div>
        <ProductTabs tabs={tabs} />
        {rel.length > 0 && (
          <section className="related" aria-labelledby="relT">
            <h2 id="relT">You may also like</h2>
            <div className="cgrid4 px-rel" id="related">{rel.map((x, i) => <ProductCard key={x.id} p={x} i={i} />)}</div>
          </section>
        )}
      </div>
    </div>
  );
}
