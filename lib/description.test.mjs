import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseDescription } from "./description.ts";

test("rebuilds a specifications table that was flattened to one cell per line", () => {
  const d = parseDescription("Intro text.\nSpecifications\nParameter :\nDetails :\nModel :\nKP 702030 :\nVoltage :\nUp to 4V\n:\nFeatures\n• Light", "X");
  assert.deepEqual(d.intro, ["Intro text."]);
  assert.deepEqual(d.specs, [["Model", "KP 702030"], ["Voltage", "Up to 4V"]]);
  assert.deepEqual(d.sections.map((s) => [s.title, s.items]), [["Features", ["Light"]]]);
});

test("an empty cell does not shift the rows around it", () => {
  const d = parseDescription("What's Included\nComponent :\nQuantity :\nBuzzer :\n1 :\nBox :\n:\nIdeal For\n• Beginners", "X");
  assert.deepEqual(d.sections[0].specs, [["Buzzer", "1"], ["Box", "–"]]);
});

test("numbered three-column tables become item and quantity", () => {
  const d = parseDescription("Kit\nS.No :\nComponents :\nQuantity :\n1 :\nESP Cable :\n1 :\n2 :\nJumper :\n30 :", "X");
  assert.deepEqual(d.sections[0].specs, [["ESP Cable", "1"], ["Jumper", "30"]]);
});

test("key: value bullets are specifications, sub-headings are kept", () => {
  const d = parseDescription("X\n• Model: A1\n• Dimensions:\n• PCB: 45mm\n• Cover: 16mm", "X");
  assert.deepEqual(d.specs, [["Model", "A1"], ["Dimensions", ""], ["PCB", "45mm"], ["Cover", "16mm"]]);
});

test("every product in the catalog keeps its text", () => {
  const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const { products } = JSON.parse(readFileSync(new URL("../backend/prisma/data/catalog.json", import.meta.url), "utf8"));
  for (const p of products) {
    const r = parseDescription(p.description, p.name);
    const out = norm(JSON.stringify([r.intro, r.specs, r.sections]));
    for (const line of p.description.split("\n").map((x) => x.trim())) {
      // headings, table headers and row numbers are replaced by the layout; real text is longer
      if (norm(line).length < 30 || (/specification/i.test(line) && /[^.]:?$/.test(line) && line.length <= 60) || norm(line) === norm(p.name)) continue;
      const parts = line.split(/:(.*)/s).map(norm).filter(Boolean);
      assert.ok(out.includes(norm(line)) || parts.every((x) => out.includes(x)), `product ${p.id} lost: ${line}`);
    }
  }
});
