import type { ProductDetails } from "./types";

// Turns a product's plain-text description into parts the product page can lay out:
// intro paragraphs, one specifications table, and titled sections (features, applications, package...).
//
// Text formats found in the catalog:
//   "• Key: value"            bullets that are really specifications
//   "• text" / "- text"       normal bullets
//   "Short line" + bullets    the short line is a heading
//   "Key :" / "Value :"       a specifications table that was flattened to one cell per line

/** An empty value marks a sub-heading row, e.g. "Dimensions". */
export type Spec = [key: string, value: string];
export type Section = { title: string; text: string[]; items: string[]; specs: Spec[] };
export type ParsedDescription = { intro: string[]; specs: Spec[]; sections: Section[]; highlights: string[] };

const BULLET = /^(?:[•●▪✓✔]|[-–*]\s)\s*/;
const SPEC_TITLE = /spec|technical|product details|parameters/i;
const FEATURE_TITLE = /feature|highlight|advantage|benefit/i;
const TABLE_HEAD = /^(specifications?|parameters?|features?|details?|values?|property|attribute|pin|pin no\.?|function|description|components?|quantity)$/i;
const CELL = /(^|\s):$/; // table cells were exported as "text :"
const NUMBERED = /^(s\.?\s?no\.?|pin|pin no\.?)$/i;
const cell = (s: string) => s.replace(/\s*:\s*$/, "").trim();
const tidyTitle = (s: string) => {
  const t = s.replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s*:\s*$/, "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const asSpec = (s: string): Spec | null => {
  const m = s.match(/^([^:]{1,40}?)\s*:\s*(\S.*)$/);
  return m && !/^https?$/i.test(m[1]) ? [m[1].trim(), m[2].trim()] : null;
};

export function parseDescription(text: string, name: string): ParsedDescription {
  const L: string[] = [];
  for (const raw of text.split("\n")) {
    const x = raw.trim();
    // A lone ":" either slipped off the line above, or (after a finished cell) is an empty cell.
    if (x === ":" && L.length && !CELL.test(L[L.length - 1])) L[L.length - 1] += " :";
    else if (x) L.push(x);
  }
  if (L[0]?.toLowerCase() === name.trim().toLowerCase()) L.shift();

  const intro: string[] = [];
  const specs: Spec[] = [];
  const all: Section[] = [];
  let cur: Section | null = null;
  const open = (title: string) => {
    cur = { title, text: [], items: [], specs: [] };
    all.push(cur);
    return cur;
  };

  for (let i = 0; i < L.length; i++) {
    const x = L[i];
    if (BULLET.test(x)) {
      (cur ?? open("")).items.push(x.replace(BULLET, ""));
      continue;
    }
    // A flattened table: a run of "Cell :" lines, two (or three) per row.
    if (CELL.test(x)) {
      let end = i;
      while (end < L.length && /:$/.test(L[end]) && !BULLET.test(L[end])) end++;
      const cells = L.slice(i, end).map((c) => cell(c) || "–");
      const numbered = NUMBERED.test(cells[0]) && cells[3] === "1";
      const three = cells.length >= 6 && cells.length % 3 === 0 && (numbered || cells.length % 2 === 1);
      if (three || (cells.length >= 4 && cells.length % 2 === 0)) {
        const title: string = cur && !(cur as Section).items.length ? (cur as Section).title : "";
        const pins = /^pin/i.test(cells[0]);
        let rows: Spec[] = [];
        if (three && !numbered) for (let k = 0; k < cells.length; k += 3) rows.push([`${cells[k]} / ${cells[k + 1]}`, cells[k + 2]]);
        else if (three) for (let k = 3; k < cells.length; k += 3) rows.push(pins ? [`${cells[k]} · ${cells[k + 1]}`, cells[k + 2]] : [cells[k + 1], cells[k + 2]]);
        else for (let k = 0; k < cells.length; k += 2) rows.push([cells[k], cells[k + 1]]);
        if (!three && rows[0].every((c) => TABLE_HEAD.test(c))) rows = rows.slice(1);
        // Pin-outs and parts lists keep their own heading; everything else is the specifications table.
        if (three || pins || (title && !SPEC_TITLE.test(title))) (title ? (cur as unknown as Section) : open(pins ? "Pin configuration" : numbered ? "Package includes" : "Details")).specs.push(...rows);
        else specs.push(...rows);
        i = end - 1;
        cur = null;
        continue;
      }
    }
    const next = L[i + 1] ?? "";
    const beforeList = BULLET.test(next) || /:$/.test(next);
    if (x.length <= 60 && !/[.!?]$/.test(x) && beforeList && !asSpec(x)) {
      const c = cur as Section | null;
      if (c && c.title && !c.items.length && !c.text.length && !c.specs.length && /:$/.test(x)) {
        c.text.push(x); // a heading followed by a lead-in line: "Wiring", "There are usually two wires:"
        continue;
      }
      open(tidyTitle(x));
      continue;
    }
    // Plain paragraph: part of the intro until the first list, afterwards its own text.
    if (!all.length && !specs.length) intro.push(x);
    else (cur && !(cur as Section).items.length ? (cur as Section) : open("")).text.push(x);
  }

  const sections: Section[] = [];
  for (const s of all) {
    const pairs = s.items.map(asSpec);
    const isSpecs = pairs.filter(Boolean).length >= Math.max(2, s.items.length * 0.6);
    if (isSpecs && (!s.title || SPEC_TITLE.test(s.title))) {
      const rest: string[] = [];
      s.items.forEach((it, k) => {
        if (pairs[k]) specs.push(pairs[k]!);
        else if (/:$/.test(it) && pairs[k + 1]) specs.push([cell(it), ""]); // "Dimensions:" with its rows below
        else rest.push(it);
      });
      if (rest.length || s.text.length) sections.push({ title: rest.length ? "More details" : "", text: s.text, items: rest, specs: [] });
      continue;
    }
    if (isSpecs) {
      s.specs.push(...pairs.filter((p): p is Spec => !!p));
      s.items = s.items.filter((_, k) => !pairs[k]);
    }
    if (s.items.length || s.specs.length || s.text.length) sections.push(s);
  }

  // The same row twice (a table and a bullet list saying the same thing) is shown once; different values are all kept.
  const seen = new Set<string>();
  const unique = specs.filter(([k, v]) => {
    const id = `${k}:${v}`.toLowerCase();
    return k !== "–" && !seen.has(id) && seen.add(id);
  });
  return { intro, specs: unique, sections, highlights: pickHighlights(sections, unique) };
}

/** Kits have hand-written structured details; show them in the same layout. */
export function fromDetails(d: ProductDetails): ParsedDescription {
  const sec = (title: string, items?: string[]): Section[] => (items?.length ? [{ title, text: [], items, specs: [] }] : []);
  const sections = [...sec("Features", d.features), ...sec("Package includes", d.contents), ...sec("What you can learn", d.learn)];
  const specs = d.specs ?? [];
  return { intro: [d.intro], specs, sections, highlights: pickHighlights(sections, specs) };
}

/** Up to 4 short points shown beside the price. Only text that is already in the description. */
function pickHighlights(sections: Section[], specs: Spec[]): string[] {
  const short = (a: string[]) => a.filter((x) => x.length >= 8 && x.length <= 90).slice(0, 4);
  const features = short(sections.find((s) => FEATURE_TITLE.test(s.title))?.items ?? []);
  if (features.length >= 3) return features;
  return short(specs.filter(([k, v]) => v && !/^(product )?(name|type)$|brand/i.test(k)).map(([k, v]) => `${k}: ${v}`));
}
