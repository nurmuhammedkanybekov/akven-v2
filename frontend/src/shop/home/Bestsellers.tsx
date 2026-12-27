import { useState } from "react";
import { getBestsellers } from "../../api/endpoints";
import type { Category, ProductSummary } from "../../api/types";
import { Skeleton } from "../../components/Alert";
import { Button } from "../../components/Button";
import { LoadFailed } from "../../components/LoadFailed";
import { ProductCard } from "../../components/ProductCard";
import { loadSockSpecs, pictureIn, type SockSpecs } from "../fitting/specs";
import { colourGap } from "../make/design";
import { useAsync } from "../../hooks/useAsync";
import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";

const SHELVES: Array<Category | null> = [null, "MEN", "WOMEN", "KIDS"];

/**
 * The bestsellers are mostly the plain classics, and every one of them is photographed in white or grey first. Here each
 * card opens in another of its own colours, the one least like the cards before it, so the row shows what they come in.
 */
export function inColours(items: ProductSummary[], specs: SockSpecs | null): Array<{ product: ProductSummary; hex: string | null }> {
  const used: string[] = [];
  return items.map((product) => {
    let hex: string | null = null, far = -1;
    for (const c of product.colors) {
      if (!pictureIn(specs, product.slug, product.image?.url, c)) continue;
      const gap = Math.min(60, ...used.map((x) => colourGap(x, c)));
      if (gap > far) { far = gap; hex = c; }
    }
    if (!hex) return { product, hex };
    used.push(hex);
    const show = (view: 1 | 2) => ({ ...product.image!, url: pictureIn(specs, product.slug, product.image?.url, hex!, view)! });
    return { product: { ...product, image: show(1), hoverImage: product.hoverImage && show(2) }, hex };
  });
}

/**
 * What people buy most, from the shop's own paid orders. When too few have sold yet (a new shop, a quiet shelf) the
 * list is topped up with the newest socks and the heading says "new on the shelf" instead, so nothing is called a
 * bestseller that is not one.
 */
export function Bestsellers() {
  const { t } = useT();
  const [cat, setCat] = useState<Category | null>(null);
  const best = useAsync((signal) => getBestsellers(cat, 8, signal), [cat]);
  const specs = useAsync(() => loadSockSpecs(), []);
  const real = (best.data?.sold ?? 0) >= 4;
  return (
    <section className="av-front-block" aria-labelledby="best-title">
      <div className="av-container">
        <header className="av-front__head">
          <h2 id="best-title">{t(real ? "best2.title" : "best2.titleNew")}</h2>
          <div className="av-chips" role="group" aria-label={t("best.filter")}>
            {SHELVES.map((c) => (
              <button key={c ?? "all"} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c ? t(`nav.${c.toLowerCase()}` as MessageKey) : t("height.all")}
              </button>
            ))}
          </div>
        </header>
        {best.loading && !best.data && <div className="av-grid-products">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={360} />)}</div>}
        {best.error && !best.loading && <LoadFailed message="best.error" onRetry={best.reload} />}
        {best.data && !specs.loading && (
          <div className={`av-grid-products av-shelf${best.loading ? " is-loading" : ""}`} key={cat ?? "all"}>
            {inColours(best.data.items, specs.data).map(({ product: p, hex }) => <ProductCard key={p.slug} product={p} to={`/products/${p.slug}${hex ? `?colour=${hex.slice(1)}` : ""}`} />)}
          </div>
        )}
        <div className="av-row av-shelf__more"><Button to="/shop" variant="secondary">{t("best.all")}</Button></div>
      </div>
    </section>
  );
}
