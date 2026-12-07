import type { ProductDetails } from "@/lib/types";

// Formats the plain-text description the same way the old site did:
// "• Key: value" lines become a list, short lines ending before a list become headings.
export function Description({ text, name }: { text: string; name: string }) {
  const L = text.split("\n").map((x) => x.trim()).filter(Boolean);
  const out: React.ReactNode[] = [];
  let ul: React.ReactNode[] = [];
  const flush = () => {
    if (ul.length) out.push(<ul key={"u" + out.length}>{ul}</ul>);
    ul = [];
  };
  L.forEach((x, k) => {
    if (k === 0 && x.toLowerCase() === name.toLowerCase()) return;
    if (x.startsWith("•")) {
      const v = x.replace(/^•\s*/, "");
      const m = v.match(/^([^:]{1,40}):\s*(.+)$/);
      ul.push(<li key={k}>{m ? <><b>{m[1]}:</b> {m[2]}</> : v}</li>);
      return;
    }
    flush();
    const next = L[k + 1] || "";
    if (x.length <= 48 && !/\.$/.test(x) && next.startsWith("•")) out.push(<h3 key={"h" + k}>{x.replace(/:$/, "")}</h3>);
    else out.push(<p key={"p" + k}>{x}</p>);
  });
  flush();
  return <>{out}</>;
}

export function KitDetails({ d }: { d: ProductDetails }) {
  const li = (a: string[]) => <ul>{a.map((x) => <li key={x}>{x}</li>)}</ul>;
  return (
    <>
      <p>{d.intro}</p>
      {d.specs && <><h2>Specifications</h2><table><tbody>{d.specs.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></>}
      {d.features && <><h2>Features</h2>{li(d.features)}</>}
      <h2>Package includes</h2>{li(d.contents)}
      {d.learn && <><h2>What you can learn</h2>{li(d.learn)}</>}
    </>
  );
}
