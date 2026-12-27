import type { ProductSummary } from "../../api/types";
import { SOCK_COLOURS as C, type SockCut, type SockPattern, type SockSpec } from "../../brand/sockDrawing";
import type { SockSpecs } from "../fitting/specs";

/** The patterns a visitor can put on a sock: only ones the shop really sells, so there is always something to find. */
export const PATTERNS = [
  "plain", "stripes", "multistripe", "argyle", "checker", "houndstooth", "zigzag", "dots", "fairisle", "oimo", "shyrdak",
  "snow", "stars", "moons", "flowers", "cherries", "lemons", "leopard", "camo", "mountains",
] as const satisfies readonly SockPattern[];
export type MakePattern = (typeof PATTERNS)[number];

export const CUTS = ["no-show", "ankle", "crew", "mid-long", "knee-high"] as const satisfies readonly SockCut[];

/** The yarns on the shelf, in the order of the wall: pale, round the colour wheel, dark. */
export const YARNS = ["white", "beige", "pink", "red", "burgundy", "coral", "mustard", "olive", "forest", "mint", "sky", "navy", "lilac", "plum", "brown", "charcoal"] as const satisfies readonly (keyof typeof C)[];
export type Yarn = (typeof YARNS)[number];

export interface Design { cut: SockCut; pattern: MakePattern; main: Yarn; accent: Yarn }

export const FIRST: Design = { cut: "crew", pattern: "oimo", main: "navy", accent: "burgundy" };

export const hexOf = (y: Yarn): string => C[y];

/** A third colour where the pattern has one: cream, or gold when the sock is already pale. */
export const specOf = (d: Design): SockSpec => {
  const pale = (y: Yarn) => y === "white" || y === "beige";
  return { cut: d.cut, pattern: d.pattern, main: C[d.main], accent: C[d.accent], second: pale(d.main) || pale(d.accent) ? C.gold : C.cream };
};

const oneOf = <T extends string>(list: readonly T[], v: string | null, other: T): T => (list as readonly string[]).includes(v ?? "") ? (v as T) : other;

/** The design as a link ("?p=argyle&c=crew&m=navy&a=mustard"), so it can be sent to someone; anything unknown falls back. */
export const toQuery = (d: Design) => `p=${d.pattern}&c=${d.cut}&m=${d.main}&a=${d.accent}`;
export function fromQuery(q: URLSearchParams): Design {
  return { pattern: oneOf(PATTERNS, q.get("p"), FIRST.pattern), cut: oneOf(CUTS, q.get("c"), FIRST.cut), main: oneOf(YARNS, q.get("m"), FIRST.main), accent: oneOf(YARNS, q.get("a"), FIRST.accent) };
}

/** Another sock than the one shown, with two different yarns. */
export function surprise(now: Design, random = Math.random): Design {
  const any = <T,>(list: readonly T[], not?: T): T => { const l = list.filter((x) => x !== not); return l[Math.floor(random() * l.length)]; };
  const main = any(YARNS, now.main);
  return { cut: now.cut, pattern: any(PATTERNS.slice(1), now.pattern), main, accent: any(YARNS, main) };
}

/** How different two colours look, from 0 to about 100 (CIELAB). */
export function colourGap(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl), z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const p = lab(a), q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Patterns a person would call alike, so "zigzag" finds stripes before it finds bears. */
const ALIKE: SockPattern[][] = [
  ["plain", "rib", "cable"], ["stripes", "multistripe", "bands", "rainbow", "zigzag", "waves", "pinstripe"],
  ["argyle", "checker", "houndstooth", "gingham", "colorblock"], ["fairisle", "snow", "oimo", "shyrdak"],
  ["stars", "moons", "dots", "hearts", "sparkle"], ["flowers", "cherries", "lemons"], ["leopard", "camo", "paws"], ["mountains", "skyline"],
];

export interface Match { product: ProductSummary; hex: string }

/** The socks in stock that are closest to the design, each in the colour that suits it best. Pattern counts most, then colour, then height. */
export function closest(design: Design, products: ProductSummary[], specs: SockSpecs, n = 4): Match[] {
  const want = specOf(design);
  const scored: Array<Match & { score: number; look: string }> = [];
  for (const product of products) {
    const entry = specs[product.slug];
    if (!product.inStock || !entry?.s) continue;
    const s = entry.s, pattern = s.pattern ?? "plain";
    const base = (pattern === want.pattern ? 0 : ALIKE.some((g) => g.includes(pattern) && g.includes(want.pattern!)) ? 38 : 75)
      + Math.abs(CUTS.indexOf(s.cut) - CUTS.indexOf(want.cut)) * 9;
    for (const hex of product.colors) {
      const c = entry.c?.[hex.toUpperCase()];
      const score = base + colourGap(c?.[0] ?? s.main, want.main) * 0.8 + colourGap(c?.[1] ?? s.accent, want.accent) * 0.3;
      scored.push({ product, hex, score, look: `${pattern} ${c?.[0] ?? s.main}` });
    }
  }
  scored.sort((a, b) => a.score - b.score);
  // One of each: the same snowflakes for men and for kids would fill the answer with one sock.
  const out: Match[] = [], looks = new Set<string>();
  for (const m of scored) {
    if (out.length === n) break;
    if (looks.has(m.look) || out.some((o) => o.product.slug === m.product.slug)) continue;
    looks.add(m.look);
    out.push({ product: m.product, hex: m.hex });
  }
  return out;
}
