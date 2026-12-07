import Link from "next/link";
import { onSale, pctOff, rs } from "@/lib/money";
import { CardBuy, WishHeart } from "./CardActions";

export type { CardData } from "@/lib/types";
import type { CardData } from "@/lib/types";

export function ProductCard({ p, i = 0 }: { p: CardData; i?: number }) {
  const sale = onSale(p);
  return (
    <article className="card2 pc" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
      <div className="pc-media">
        <Link className={"c2img" + (p.img2 ? " has2" : "")} href={p.href} aria-label={p.name}>
          <img className="ph" src={p.img} alt={p.name} loading="lazy" decoding="async" />
        </Link>
        {p.out ? <span className="pc-badge out">Sold out</span> : sale ? <span className="pc-badge">−{pctOff(p)}%</span> : null}
        <WishHeart id={p.id} />
      </div>
      <div className="pc-body">
        <p className="pc-cat">{p.cat}</p>
        <h3><Link href={p.href}>{p.name}</Link></h3>
        <div className="c2price">
          {sale ? (
            <><span className="now">{rs(p.price)}</span><s>{rs(p.mrp!)}</s></>
          ) : (
            <span className="now reg">{rs(p.price)}</span>
          )}
        </div>
        <CardBuy id={p.id} name={p.name} out={p.out} img={p.img} price={p.price} />
      </div>
    </article>
  );
}
