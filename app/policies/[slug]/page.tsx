import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import POL from "@/lib/policies.json";
import { DocNav } from "@/components/info/DocNav";
import { ShippingEstimate, Toc } from "@/components/info/Bits";

type Pol = { label: string; intro: string; sec: [string, string][] };
const get = (slug: string) => (POL as unknown as Record<string, Pol>)[slug] as Pol | undefined;

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(POL).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const d = get((await params).slug);
  return d ? { title: d.label, description: d.intro.slice(0, 160) } : {};
}

export default async function Policy({ params }: PageProps<"/policies/[slug]">) {
  const { slug } = await params;
  const d = get(slug);
  if (!d) notFound();
  return (
    <div className="page light" data-page="policy">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b id="polCrumb">{d.label}</b></nav>
        <div className="doc">
          <DocNav cur={`/policies/${slug}`} />
          <article className="policy" id="policy">
            <h1>{d.label}</h1>
            <p className="intro">{d.intro}</p>
            <Toc items={d.sec.map(([h]) => h)} />
            {d.sec.map(([h, body], i) => {
              // Static policy HTML written by the store (no user input). The delivery estimate widget is rendered by React.
              const [html, hasEst] = body.includes('<div class="est2"') ? [body.slice(0, body.indexOf('<div class="est2"')), true] : [body, false];
              return (
                <section id={`s${i}`} key={i}>
                  <h2><i>{String(i + 1).padStart(2, "0")}</i>{h}</h2>
                  <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />
                  {hasEst && <ShippingEstimate />}
                </section>
              );
            })}
          </article>
        </div>
      </div>
    </div>
  );
}
