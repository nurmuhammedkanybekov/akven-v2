import { useMemo, useState } from "react";
import type { ImageView, ProductDetail, VariantView } from "../api/types";
import { useT } from "../i18n/I18n";

/** Sizes in the order people read them: XS, S, M, L, XL, then numbers low to high, then anything else. */
const ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
export function bySize(a: string, b: string): number {
  const rank = (s: string) => { const i = ORDER.indexOf(s.toUpperCase()); if (i >= 0) return i; const n = parseFloat(s); return Number.isFinite(n) ? 100 + n : 1000; };
  return rank(a) - rank(b) || a.localeCompare(b);
}

/**
 * Choosing a colour, size and pack for one product, shared by the product page and the quick view so both behave the
 * same. Starts on an option in stock, in the colour of the main picture; picking one option keeps the others where possible, so changing colour
 * does not reset the size. The pictures follow the colour: the chosen colour's own pictures when it has some, the
 * product's general pictures otherwise.
 */
export function useVariantChoice(product: ProductDetail, initialHex?: string | null) {
  const { t } = useT();
  const variants = product.variants;
  // A link may ask for a colour (the fitting room's "see this pair"). Otherwise the page opens in the colour of the
  // product's main picture, the one that was clicked on the shelf: the first colour that has pictures of its own.
  // A colour without any shows the main picture itself, so there the first option in stock is right as it is.
  const [sku, setSku] = useState(() => {
    const hex = initialHex?.toUpperCase();
    const asked = hex ? variants.filter((v) => v.colorHex?.toUpperCase() === hex) : [];
    const ready = (list: VariantView[]) => list.filter((v) => v.availableQty > 0).sort((a, b) => (a.packSize ?? 1) - (b.packSize ?? 1))[0];
    const first = ready(variants) ?? variants[0];
    const pictured = product.images.some((i) => i.color && i.color === first?.color) ? product.images.find((i) => i.color)?.color : null;
    return (ready(asked) ?? asked[0] ?? (pictured ? ready(variants.filter((v) => v.color === pictured)) : undefined) ?? first)?.sku;
  });
  const current: VariantView | undefined = variants.find((v) => v.sku === sku);

  const colors = useMemo(() => {
    const seen = new Map<string, VariantView>();
    for (const v of variants) { const key = `${v.color ?? ""}|${v.colorHex ?? ""}`; if (!seen.has(key)) seen.set(key, v); }
    return [...seen.values()];
  }, [variants]);
  const sameColor = variants.filter((v) => v.color === current?.color && v.colorHex === current?.colorHex);
  const sizes = [...new Set(sameColor.map((v) => v.size).filter((s): s is string => !!s))].sort(bySize);
  const packs = [...new Set(sameColor.filter((v) => v.size === current?.size).map((v) => v.packSize).filter((p): p is number => p !== null))];

  function pick(change: Partial<Pick<VariantView, "color" | "colorHex" | "size" | "packSize">>) {
    const want = { color: current?.color, colorHex: current?.colorHex, size: current?.size, packSize: current?.packSize, ...change };
    const score = (v: VariantView) => (v.color === want.color ? 4 : 0) + (v.colorHex === want.colorHex ? 4 : 0) + (v.size === want.size ? 2 : 0) + (v.packSize === want.packSize ? 1 : 0);
    // Two options can be the same colour, size and pack (the owners added one twice): the one in stock wins, whatever
    // order the server lists them in, so a sock on the shelf is never shown as sold out.
    const inStock = (v: VariantView) => (v.availableQty > 0 ? 1 : 0);
    const best = [...variants].filter((v) => Object.entries(change).every(([k, val]) => v[k as keyof VariantView] === val))
      .sort((a, b) => score(b) - score(a) || inStock(b) - inStock(a))[0];
    if (best) setSku(best.sku);
  }

  const images: ImageView[] = useMemo(() => {
    const own = product.images.filter((i) => i.color && i.color === current?.color);
    if (own.length) return own;
    const general = product.images.filter((i) => !i.color);
    return general.length ? general : product.images;
  }, [product.images, current?.color]);

  /** "Navy, M, 3 pairs": how the option is named in the bag. */
  const label = (v: VariantView) => [v.color, v.size, v.packSize && v.packSize > 1 ? t("pdp.pairsN", { n: v.packSize }) : null].filter(Boolean).join(", ") || null;

  return { current, colors, sizes, packs, pick, label, images };
}
