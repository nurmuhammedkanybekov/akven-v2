import { describe, expect, it } from "vitest";
import type { ProductSummary } from "../api/types";
import { hangByColour, isPlain, placeOf, wallPicture } from "../shop/home/wall";
import { pickWall } from "../shop/home/SockWall";
import hung from "../shop/home/wall.json";

const sock = (slug: string, over: Partial<ProductSummary> = {}) =>
  ({ slug, name: slug, inStock: true, cut: { slug: "crew", name: "Crew" }, image: { url: `/media/products/${slug}-1.webp`, alt: "" }, ...over }) as ProductSummary;

describe("the wall of socks", () => {
  it("runs from white through the colours to black", () => {
    const at = ([[240, 238, 230], [180, 40, 50], [220, 180, 60], [60, 120, 70], [40, 60, 130], [25, 25, 28]] as [number, number, number][]).map(placeOf);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("has a picture for a rendered sock and none for a photograph or a box", () => {
    expect(wallPicture("/media/products/argyle-crew-1.webp")).toMatchObject({ src: "/media/wall/argyle-crew.webp" });
    expect(wallPicture("/media/uploads/photo.jpg")).toBeNull();
    expect(wallPicture(null)).toBeNull();
  });

  it("hangs each design once, skips what is sold out, and stays mostly in colour", () => {
    const all = Object.keys(hung).map((slug) => sock(slug));
    const wall = pickWall([[sock("oimo-crew", { inStock: false }), ...all], all, all], 36);
    expect(new Set(wall.map((p) => p.slug.split("-")[0])).size).toBe(wall.length);
    expect(wall.length).toBeGreaterThan(24);
    expect(wall.filter(isPlain).length).toBeLessThanOrEqual(12);
    expect(hangByColour(wall)).toHaveLength(wall.length);
    expect(pickWall([[sock("oimo-crew", { inStock: false })]], 36)).toEqual([]);
  });
});
