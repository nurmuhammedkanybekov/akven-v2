/**
 * The demo catalogue's socks and boxes as data: what each one looks like, in every colour. It writes specs.json, which
 * the fitting room draws from, and (with --jobs) the list of pictures that scripts/render3d models and lights in 3D.
 * Run: npm run art
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SOCK_COLOURS as C, sockCloth } from "../src/brand/sockDrawing.ts";
import { COLLECTION_2 } from "./collection-2.mjs";
import { COLLECTION_3 } from "./collection-3.mjs";
import { COLLECTION_4 } from "./collection-4.mjs";
import { LEGACY_COLOURS, collectionColours, colourSlug, colourise } from "./colours.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const S = (cut, main, accent, pattern = "plain", extra = {}) => ({ cut, main, accent, pattern, ...extra });

/** Every demo product: its backdrop tint, and either a sock or a box. */
const PRODUCTS = {
  // the first catalogue (V2, V4)
  "wool-crew-classic":    { tint: "#efeae0", sock: S("crew", C.charcoal, C.grey, "rib") },
  "bamboo-no-show":       { tint: "#f3e8e3", sock: S("no-show", C.white, C.beige) },
  "merino-dress-black":   { tint: "#ebe7df", sock: S("crew", C.black, C.gold, "pinstripe", { heel: false }) },
  "sport-cushion-crew":   { tint: "#e9ebec", sock: S("crew", C.white, C.navy, "stripes") },
  "thermal-knee-high":    { tint: "#ece4d8", sock: S("knee-high", C.charcoal, C.beige, "rib") },
  "cotton-ankle-daily":   { tint: "#eeebe5", sock: S("ankle", C.white, C.grey) },
  "soft-cotton-ankle":    { tint: "#f1e7e0", sock: S("ankle", C.beige, C.rose) },
  "wool-knee-high-women": { tint: "#efe8dc", sock: S("knee-high", C.cream, C.brown, "rib") },
  "sport-ankle-women":    { tint: "#f3e8e6", sock: S("ankle", C.white, C.pink, "stripes") },
  "kids-cartoon-crew":    { tint: "#e7eef1", sock: S("crew", C.sky, C.mustard, "multistripe", { second: C.coral }) },
  "kids-sport-ankle":     { tint: "#e8eee9", sock: S("ankle", C.white, C.mint, "stripes") },
  // the fuller assortment (V18)
  "business-rib-crew":    { tint: "#e6e8ec", sock: S("crew", C.navy, C.navy, "rib", { heel: false }) },
  "argyle-crew":          { tint: "#ece6d8", sock: S("crew", C.navy, C.gold, "argyle", { second: C.cream }) },
  "seoul-stripe-crew":    { tint: "#e6edf2", sock: S("crew", C.sky, C.mustard, "multistripe", { second: C.coral }) },
  "five-toe-ankle":       { tint: "#ebebea", sock: S("ankle", C.black, C.grey, "plain", { toes: true }) },
  "run-compression":      { tint: "#ece8dd", sock: S("mid-long", C.black, C.mustard, "compression") },
  "mountain-hiker-crew":  { tint: "#e9e7da", sock: S("crew", C.olive, C.oat, "rib") },
  "bamboo-no-show-men":   { tint: "#e8e8e6", sock: S("no-show", C.black, C.charcoal) },
  "oimo-crew":            { tint: "#ece4d6", sock: S("crew", C.navy, C.brick, "oimo", { second: C.gold }) },
  "lace-trim-ankle":      { tint: "#f3e9e6", sock: S("ankle", C.white, C.rose, "plain", { lace: true, second: "#ffffff" }) },
  "little-heart-crew":    { tint: "#f4e6e8", sock: S("crew", C.pink, C.red, "hearts") },
  "cashmere-touch-crew":  { tint: "#efe8dc", sock: S("crew", C.oat, C.beige, "plain", { fluffy: true }) },
  "polka-no-show":        { tint: "#f3e7e6", sock: S("no-show", C.rose, C.white, "dots") },
  "yoga-grip":            { tint: "#e7eee6", sock: S("ankle", C.sage, C.coral, "plain", { grip: true, second: C.white }) },
  "cloud-home-socks":     { tint: "#ece8f2", sock: S("mid-long", C.lilac, C.white, "plain", { fluffy: true, grip: true, heel: false }) },
  "oimo-knee-high":       { tint: "#efe7d6", sock: S("knee-high", C.cream, C.navy, "oimo", { second: C.gold }) },
  "sparkle-ankle":        { tint: "#e9e6e1", sock: S("ankle", C.black, C.gold, "sparkle", { second: "#ffffff" }) },
  "five-toe-no-show":     { tint: "#f0e9e0", sock: S("no-show", C.beige, C.oat, "plain", { toes: true }) },
  "rib-knee-high":        { tint: "#ebe7e2", sock: S("knee-high", C.black, C.black, "rib", { heel: false }) },
  "little-bear-crew":     { tint: "#efe7da", sock: S("crew", C.beige, C.brown, "bear", { second: C.cream }) },
  "dino-ankle":           { tint: "#e5eee8", sock: S("ankle", C.mint, C.forest, "dino", { second: C.white }) },
  "kids-home-grip":       { tint: "#f1e4e2", sock: S("crew", C.red, C.white, "stripes", { grip: true, second: C.mustard }) },
  "school-knee-high":     { tint: "#e6e9ef", sock: S("knee-high", C.navy, C.white, "stripes", { heel: false }) },
  "first-steps":          { tint: "#f4e8ec", sock: S("ankle", C.pink, C.white, "dots", { grip: true, second: C.coral }) },
  "snowflake-crew-kids":  { tint: "#efe4e2", sock: S("crew", C.red, C.white, "snow") },
  // bundles and gift boxes
  "bazaar-family-pack": { tint: "#efe9d8", box: { colour: "#e9dfc8", ribbon: C.brick, emblem: "oimo",
    socks: [S("crew", C.charcoal, C.grey, "rib"), S("ankle", C.beige, C.rose), S("crew", C.sky, C.mustard, "multistripe", { second: C.coral })] } },
  "winter-warm-bundle": { tint: "#ece4d8", box: { colour: C.forest, ribbon: C.gold, emblem: "snow",
    socks: [S("knee-high", C.charcoal, C.beige, "rib"), S("crew", C.oat, C.beige, "plain", { fluffy: true }), S("crew", C.red, C.white, "snow")] } },
  "gift-box-8-march": { tint: "#f4e6e6", box: { colour: "#e7c3c3", ribbon: C.gold, emblem: "tulip",
    socks: [S("ankle", C.white, C.rose, "plain", { lace: true, second: "#ffffff" }), S("crew", C.pink, C.red, "hearts"), S("ankle", C.black, C.gold, "sparkle", { second: "#ffffff" }), S("crew", C.lilac, C.white, "plain", { fluffy: true })] } },
  "gift-box-23-feb": { tint: "#e5e8ee", box: { colour: C.navy, ribbon: C.gold, emblem: "star",
    socks: [S("crew", C.navy, C.gold, "argyle", { second: C.cream }), S("crew", C.charcoal, C.charcoal, "rib", { heel: false }), S("crew", C.navy, C.brick, "oimo", { second: C.gold })] } },
  "nooruz-box": { tint: "#efe6d6", box: { colour: C.brick, ribbon: C.gold, emblem: "oimo",
    socks: [S("crew", C.cream, C.navy, "oimo", { second: C.gold }), S("crew", C.navy, C.brick, "oimo", { second: C.gold }), S("ankle", C.cream, C.brick, "oimo", { second: C.gold })] } },
  "new-year-box": { tint: "#e6ece6", box: { colour: C.forest, ribbon: C.red, emblem: "snow",
    socks: [S("crew", C.red, C.white, "snow"), S("crew", C.white, C.red, "snow"), S("mid-long", C.lilac, C.white, "plain", { fluffy: true, heel: false })] } },
  "back-to-school-pack": { tint: "#e9ebf0", box: { colour: C.mustard, ribbon: C.navy, emblem: "pencil",
    socks: [S("knee-high", C.navy, C.white, "stripes", { heel: false }), S("crew", C.white, C.navy, "stripes"), S("ankle", C.white, C.mint, "stripes")] } },
  "office-week-pack": { tint: "#e8e8ea", box: { colour: C.charcoal, ribbon: C.gold, emblem: "week",
    socks: [S("crew", C.navy, C.navy, "rib", { heel: false }), S("crew", C.black, C.gold, "pinstripe", { heel: false }), S("crew", C.charcoal, C.charcoal, "rib", { heel: false }), S("crew", C.navy, C.gold, "argyle", { second: C.cream })] } },
};

for (const p of [...COLLECTION_2, ...COLLECTION_4]) PRODUCTS[p.slug] = p.box ? { tint: p.tint, box: p.box } : { tint: p.tint, sock: p.sock };
// The classics are drawn in their first colour by default.
for (const p of COLLECTION_3) PRODUCTS[p.slug] = { tint: p.tint, sock: colourise(p.sock, collectionColours(p)[0][1]) };

/** Every sock product's colours, for the pictures that change with the colour chosen. */
const COLOURS = { ...LEGACY_COLOURS };
for (const p of [...COLLECTION_2, ...COLLECTION_3, ...COLLECTION_4]) if (!p.box) COLOURS[p.slug] = collectionColours(p);
const BASE = Object.fromEntries([...COLLECTION_3].map((p) => [p.slug, p.sock]));

/**
 * `--jobs <file>`: writes what every picture shows (the cut, the kind of knit and the cloth's
 * colours) for scripts/render3d, which models and lights the socks in 3D.
 */
if (process.argv[2] === "--jobs") {
  const shape = (x) => ({
    cut: x.cut, relief: x.pattern === "rib" ? "rib" : x.pattern === "cable" ? "cable" : "plain", fluffy: !!x.fluffy, toes: !!x.toes,
    add: ["bear", "cat", "bunny", "dino"].includes(x.pattern) ? x.pattern : x.pompom ? "pompom" : "", main: x.main, accent: x.accent,
  });
  const jobs = [];
  const socks = (name, list, box = null) => jobs.push({ name, box, socks: list.map((x) => ({ ...shape(x), cloth: sockCloth(x, "c") })) });
  for (const [slug, p] of Object.entries(PRODUCTS)) {
    if (p.box) { socks(slug, p.box.socks, { colour: p.box.colour, ribbon: p.box.ribbon }); continue; }
    socks(slug, [p.sock]);
    for (const [name, hex] of COLOURS[slug] ?? []) socks(`${slug}--${colourSlug(name)}`, [colourise(BASE[slug] ?? p.sock, hex)]);
  }
  fs.writeFileSync(process.argv[3], JSON.stringify(jobs));
  console.log(`${jobs.length} pictures listed in ${process.argv[3]}`);
  process.exit(0);
}

const outDir = path.join(root, "public/media/products");
fs.mkdirSync(outDir, { recursive: true });

// The drawing behind every sock product, for the fitting room, which draws the chosen sock on a leg: the sock as
// drawn, and per colour (by its hex, as the shop lists it) the main and accent colours that change, and the name its pictures are filed under; for a gift
// box, the socks inside it.
const specs = {};
for (const [slug, p] of Object.entries(PRODUCTS)) {
  if (p.box) { specs[slug] = { b: p.box.socks.map(({ solid, ...spec }) => spec) }; continue; }
  const c = {};
  for (const [name, hex] of COLOURS[slug] ?? []) { const s = colourise(BASE[slug] ?? p.sock, hex); c[hex.toUpperCase()] = [s.main, s.accent, colourSlug(name)]; }
  const { solid, ...spec } = p.sock;
  specs[slug] = { s: spec, c };
}
fs.writeFileSync(path.join(outDir, "specs.json"), JSON.stringify(specs) + "\n");
console.log(`wrote the drawings of ${Object.keys(specs).length} socks and boxes to public/media/products/specs.json`);
