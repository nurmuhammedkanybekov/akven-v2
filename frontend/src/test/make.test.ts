import { describe, expect, it } from "vitest";
import type { ProductSummary } from "../api/types";
import { closest, colourGap, FIRST, fromQuery, PATTERNS, surprise, toQuery, YARNS, type Design } from "../shop/make/design";
import { pictureIn, type SockSpecs } from "../shop/fitting/specs";
import { inColours } from "../shop/home/Bestsellers";

const sock = (slug: string, colors: string[], over: Partial<ProductSummary> = {}) =>
  ({ slug, name: slug, inStock: true, colors, image: { url: `/media/products/${slug}-1.webp`, alt: "" }, ...over }) as ProductSummary;

const SPECS: SockSpecs = {
  "argyle-crew": { s: { cut: "crew", pattern: "argyle", main: "#1f2a44", accent: "#c9a24b" }, c: { "#1F2A44": ["#1f2a44", "#c9a24b", "navy"], "#B8323A": ["#b8323a", "#efece4", "red"] } },
  "argyle-kids": { s: { cut: "ankle", pattern: "argyle", main: "#b8323a", accent: "#efece4" }, c: { "#B8323A": ["#b8323a", "#efece4", "red"] } },
  "checker-crew": { s: { cut: "crew", pattern: "checker", main: "#b8323a", accent: "#efece4" }, c: { "#B8323A": ["#b8323a", "#efece4", "red"] } },
  "bear-crew": { s: { cut: "crew", pattern: "bear", main: "#b8323a", accent: "#efece4" }, c: { "#B8323A": ["#b8323a", "#efece4", "red"] } },
};
const want: Design = { cut: "crew", pattern: "argyle", main: "red", accent: "white" };

describe("make up a sock", () => {
  it("survives a trip through its link, and an address with nonsense falls back", () => {
    const d: Design = { cut: "knee-high", pattern: "oimo", main: "forest", accent: "mustard" };
    expect(fromQuery(new URLSearchParams(toQuery(d)))).toEqual(d);
    expect(fromQuery(new URLSearchParams("p=<script>&c=boot&m=x"))).toEqual(FIRST);
  });

  it("finds the same pattern first, in the nearest colour, then patterns that look alike", () => {
    const shelf = [sock("bear-crew", ["#B8323A"]), sock("checker-crew", ["#B8323A"]), sock("argyle-crew", ["#1F2A44", "#B8323A"])];
    const found = closest(want, shelf, SPECS);
    expect(found.map((m) => m.product.slug)).toEqual(["argyle-crew", "checker-crew", "bear-crew"]);
    expect(found[0].hex).toBe("#B8323A");
  });

  it("shows each look once and never a sock that is sold out or unknown", () => {
    const shelf = [sock("argyle-crew", ["#B8323A"]), sock("argyle-kids", ["#B8323A"]), sock("checker-crew", ["#B8323A"], { inStock: false }), sock("new-photo-sock", ["#B8323A"])];
    expect(closest(want, shelf, SPECS).map((m) => m.product.slug)).toEqual(["argyle-crew"]);
  });

  it("surprises with another pattern in two different yarns", () => {
    for (let i = 0; i < 50; i++) {
      const d = surprise(want);
      expect(PATTERNS).toContain(d.pattern);
      expect(YARNS).toContain(d.accent);
      expect(d.pattern).not.toBe(want.pattern);
      expect(d.main).not.toBe(d.accent);
    }
  });

  it("measures colours the way an eye would", () => {
    expect(colourGap("#b8323a", "#b8323a")).toBe(0);
    expect(colourGap("#b8323a", "#6e2232")).toBeLessThan(colourGap("#b8323a", "#8fb1cf"));
  });
});

describe("a product in one of its colours", () => {
  it("has a picture of its own only for our renders", () => {
    expect(pictureIn(SPECS, "argyle-crew", "/media/products/argyle-crew-1.webp", "#b8323a")).toBe("/media/products/argyle-crew--red-1.webp");
    expect(pictureIn(SPECS, "argyle-crew", "/media/uploads/photo.jpg", "#b8323a")).toBeNull();
    expect(pictureIn(null, "argyle-crew", "/media/products/argyle-crew-1.webp", "#b8323a")).toBeNull();
  });

  it("does not repeat a colour among the bestsellers while there is another", () => {
    const row = inColours([sock("argyle-kids", ["#B8323A"]), sock("argyle-crew", ["#B8323A", "#1F2A44"]), sock("photo", ["#B8323A"])], SPECS);
    expect(row.map((r) => r.hex)).toEqual(["#B8323A", "#1F2A44", null]);
    expect(row[1].product.image?.url).toBe("/media/products/argyle-crew--navy-1.webp");
  });
});
