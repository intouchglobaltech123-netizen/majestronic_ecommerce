import Link from "next/link";
import { Fragment } from "react";
import { publicApi } from "@/lib/api";
import type { CardData } from "@/lib/types";
import { PcbHero, type HeroChip } from "@/components/home/PcbHero";
import { ExplodedCar } from "@/components/home/ExplodedCar";
import { Rail } from "@/components/home/Rail";

// Rebuilt from cached catalog data at most every 10 minutes; admin edits refresh it sooner.
export const revalidate = 600;
export const metadata = { title: { absolute: "MAJESTRONICZ – DIY electronic components, robotics kits and STEM kits" } };

const PLATFORMS: [string, string, string][] = [
  ["arduino", "AR", "Arduino"], ["esp32", "E32", "ESP32"], ["raspberry", "RPi", "Raspberry Pi"], ["xiao", "XI", "Seeed XIAO"],
  ["nodemcu", "NM", "NodeMCU"], ["stm32", "ST", "STM32"], ["lora", "LR", "LoRa"], ["bluetooth", "BT", "Bluetooth"],
];

// Title case used by the old home grid ("RESISTOR, CAPACITOR, LED" -> "Resistor, Capacitor, LED")
const tc = (t: string) =>
  t.toLowerCase().replace(/(^|[\s,])(\w)/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\bLed\b/, "LED").replace(/\bEsp\b/, "ESP").replace(/And/, "&").replace(/^Stem Kit$/, "STEM Kits");

type HomeData = {
  hero: HeroChip[];
  carHref: string;
  collections: { title: string; slug: string; image: string | null; count: number }[];
  rail: { name: string; items: CardData[] }[];
  platforms: Record<string, number>;
};

export default async function Home() {
  const d = await publicApi<HomeData>("/catalog/home");
  const counts = d.platforms;
  const platform = (hidden: boolean) => ([q, pg, label]: [string, string, string], i: number) => (
    <Fragment key={q + i}>
      <Link aria-hidden={hidden || undefined} tabIndex={hidden ? -1 : undefined} className="pt lg" href={`/search?q=${q}`}>
        <span className="pg">{pg}</span><b>{label}</b><small>{counts[q]} products</small>
      </Link>
      <i className="lgd">✦</i>
    </Fragment>
  );

  return (
    <div className="page" data-page="home">
      <PcbHero chips={d.hero} carHref={d.carHref} />
      <ExplodedCar />

      <section className="trust" aria-label="Why shop with us">
        <div className="wrap trust-grid">
          <div><b>Genuine components</b><span>Tested parts for makers, students and labs</span></div>
          <div><b>Ships in 24–48 h</b><span>Tracking on WhatsApp the day after dispatch</span></div>
          <div><b>Cash on Delivery</b><span>Available across India, confirmed by phone</span></div>
          <div><b>Real support</b><span>Call or WhatsApp, Mon–Sat, 10 AM–8 PM</span></div>
        </div>
      </section>

      <section className="cats" aria-labelledby="catsT">
        <div className="wrap">
          <div className="cats-head"><h2 id="catsT">Shop by category</h2><Link href="/shop" className="viewall">View all</Link></div>
          <div className="cats-grid bento" id="catsGrid">
            {d.collections.map((col, i) => (
              <Link key={col.slug} className={"cat2" + (i === 0 ? " big" : "")} href={`/collection/${col.slug}`}>
                <span className="c2n">{String(i + 1).padStart(2, "0")}</span>
                <span className="c2pics one">{col.image && <img className="ph" src={col.image} alt="" loading="lazy" decoding="async" />}</span>
                <span className="c2txt"><b>{tc(col.title)}</b><small>{col.count} product{col.count === 1 ? "" : "s"}</small></span>
                <span className="c2go" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Rail tabs={d.rail} />

      <section className="flips">
        <div className="wrap">
          <div className="fl-head"><p className="kicker">Featured collections</p><h2>Pick your <em>next build.</em></h2></div>
          <div className="fl-grid">
            {[
              ["/category/diy-robotic-kits", "01", "/p/kit-car.webp", "DIY Robotic Kits", "Build a robot", "this weekend.", "Obstacle-avoiding, line-following and Bluetooth cars, with every part in the box.", "Explore robot kits →"],
              ["/category/kids-diy-kits", "02", "/p/wood-jcb.webp", "Kids DIY Kits", "Wooden STEM kits", "that teach by doing.", "Cut-out wooden models with simple motors, made for young makers.", "Shop STEM kits →"],
              ["/collection/esp-modules", "03", "/p/board-esp.webp", "IoT", "ESP32 & XIAO", "boards.", "Wi-Fi and Bluetooth boards for connected projects.", "Shop boards →"],
            ].map(([href, n, img, cat, title, em, d, go]) => (
              <Link key={n} className="fl" href={href}>
                <span className="fl-in">
                  <span className="fl-f"><span className="fl-n">{n}</span><span className="fl-img"><img src={img} alt="" loading="lazy" /></span><span className="fl-cat">{cat}</span><b>{title}</b><span className="fl-hint">Hover to discover ↻</span></span>
                  <span className="fl-b"><span className="fl-n">{n}</span><span className="fl-cat">{cat}</span><b>{title} <em>{em}</em></b><span className="fl-d">{d}</span><span className="fl-go">{go}</span></span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="eco3">
        <div className="e3h"><p className="kicker">Works with the platforms you build on</p><h2>Shop by <em>platform</em></h2></div>
        <div className="lgm"><div className="lgt">{PLATFORMS.map(platform(false))}{PLATFORMS.map(platform(true))}</div></div>
        <div className="lgm rev"><div className="lgt">{[...PLATFORMS.slice(4), ...PLATFORMS, ...PLATFORMS.slice(0, 4)].map(platform(true))}</div></div>
      </section>
    </div>
  );
}
