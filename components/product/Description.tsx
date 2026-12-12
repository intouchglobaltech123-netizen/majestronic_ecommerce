import type { ParsedDescription, Spec } from "@/lib/description";

/** Intro text on the left, features / applications / package contents as blocks beside it. */
export function Overview({ d, name }: { d: ParsedDescription; name: string }) {
  const lists = d.sections.filter((s) => s.title || s.items.length);
  const loose = d.sections.filter((s) => !s.title && !s.items.length).flatMap((s) => s.text);
  const text = [...d.intro, ...loose];
  return (
    <div className={"px-over" + (text.length && lists.length ? " two" : "")}>
      {text.length > 0 && (
        <div className="px-text">
          <h2>About this product</h2>
          {text.map((x, i) => <p key={i}>{x}</p>)}
        </div>
      )}
      {lists.length > 0 && (
        <div className="px-blocks">
          {lists.map((s, i) => (
            <section key={i}>
              <h3>{s.title || "Features"}</h3>
              {s.text.map((x, k) => <p key={k}>{x}</p>)}
              {s.specs.length > 0 && <SpecTable rows={s.specs} />}
              {s.items.length > 0 && <ul>{s.items.map((x, k) => <li key={k}>{x}</li>)}</ul>}
            </section>
          ))}
        </div>
      )}
      {!text.length && !lists.length && <p>{name}. See the specifications tab for details.</p>}
    </div>
  );
}

export function SpecTable({ rows }: { rows: Spec[] }) {
  return (
    <table className="px-spec">
      <tbody>
        {rows.map(([k, v], i) => v
          ? <tr key={i}><th scope="row">{k}</th><td>{v}</td></tr>
          : <tr key={i} className="sub"><th scope="rowgroup" colSpan={2}>{k}</th></tr>)}
      </tbody>
    </table>
  );
}
