import type { ProductSummary } from "../../api/types";
import hung from "./wall.json";

/** Every sock that has a picture for the wall: its size in pixels and its main colour (scripts/render3d/dress.py --wall). */
const WALL = hung as unknown as Record<string, [number, number, [number, number, number]]>;

export const wallSize = (name: string) => WALL[name] as [number, number, unknown] | undefined;

const nameOf = (url: string | null | undefined) => /^\/media\/products\/([a-z0-9-]+)-1\.webp$/.exec(url ?? "")?.[1];

/** The hanging picture of a product, or null when its cover is a real photograph (or a sock that was never hung). */
export function wallPicture(cover: string | null | undefined): { src: string; w: number; h: number } | null {
  const name = nameOf(cover);
  const size = name ? WALL[name] : undefined;
  return size ? { src: `/media/wall/${name}.webp`, w: size[0], h: size[1] } : null;
}

/** Where a colour hangs: white and cream first, then round the colour wheel from red, then grey to black. */
export function placeOf([r, g, b]: readonly [number, number, number]): number {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min, light = (max + min) / 510;
  if (c < 34 || (c < 60 && light > 0.72)) return light > 0.6 ? -light : 400 + (1 - light) * 100;
  const hue = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return ((hue * 60 + 20) % 360) + 1;   // +20: pinks and reds stay together
}

const colourOf = (p: Pick<ProductSummary, "image">) => { const n = nameOf(p.image?.url); return n ? WALL[n]?.[2] : undefined; };

/** White, grey, black and the pale naturals: the socks that carry no colour of their own. */
export const isPlain = (p: Pick<ProductSummary, "image">) => { const c = colourOf(p); const at = c ? placeOf(c) : 0; return at <= 0 || at >= 400; };

export function hangByColour<T extends Pick<ProductSummary, "image">>(socks: T[]): T[] {
  const at = (p: T) => { const c = colourOf(p); return c ? placeOf(c) : 999; };
  return [...socks].sort((a, b) => at(a) - at(b));
}
