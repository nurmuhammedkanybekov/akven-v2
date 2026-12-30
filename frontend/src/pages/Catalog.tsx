import { Fragment, useState } from "react";
import { Link, NavLink, useSearchParams } from "react-router-dom";
import { getFacets, listProducts, type CatalogQuery } from "../api/endpoints";
import type { Category, FacetOption, PageResponse, ProductSummary } from "../api/types";
import { Skeleton } from "../components/Alert";
import { LoadFailed } from "../components/LoadFailed";
import { Button } from "../components/Button";
import { HeightIcon, isCut } from "../shop/fitting/HeightIcon";
import { Chip } from "../components/Chip";
import { CloseIcon, FilterIcon } from "../components/icons";
import { ProductCard } from "../components/ProductCard";
import { RecentlyViewed } from "../shop/RecentlyViewed";
import { useAsync } from "../hooks/useAsync";
import { useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/en";
import { CATEGORIES, CATEGORY_PATH } from "../lib/labels";
import { usePricing } from "../shop/useShopInfo";
import { useMoney } from "../shop/useMoney";

const SORTS: Array<[string, MessageKey]> = [["newest", "shop.sortNew"], ["name", "shop.sortName"], ["price_asc", "shop.sortLow"], ["price_desc", "shop.sortHigh"]];
const PAGE = 12;
/** At most this many pages are shown at once (12 × 8 = 96 socks); the URL keeps how many. */
const MAX_PAGES = 8;

type Shelf = Category | "ALL";

/** A picture for each of the owners' sections, so it reads at a glance. A section they add later shows its name only. */
const SECTION_PICTURE: Record<string, string> = {
  classic: "argyle-crew", casual: "bands-crew", sport: "cycling-crew", thermal: "fair-isle-crew-women", home: "pompom-home", heritage: "shyrdak-crew",
};

/** Every page up to `upTo`, joined into one list ("Show 12 more" adds the next). */
async function loadUpTo(query: CatalogQuery, upTo: number, signal: AbortSignal): Promise<PageResponse<ProductSummary>> {
  const pages = await Promise.all(Array.from({ length: upTo + 1 }, (_, p) => listProducts({ ...query, page: p }, signal)));
  const last = pages[pages.length - 1];
  return { ...last, items: pages.flatMap((p) => p.items) };
}

/**
 * The shop window. Each shelf (all, men, women, children, gift boxes) opens on its own fabric with its socks on the
 * washing line; the owners' sections are drawn as occasions; heights, sizes and colours are filters with live counts;
 * every choice can be taken off as a tag. Everything lives in the URL, so a view can be bookmarked, shared and reached
 * with Back. The list grows twelve at a time.
 */
/** Price bands for one option, in US dollars; the labels follow the visitor's currency. */
const PRICE_BANDS: Record<string, { min?: number; max?: number }> = { low: { max: 3.99 }, mid: { min: 4, max: 6.99 }, high: { min: 7 } };

export function CatalogPage({ category }: { category?: Category }) {
  const { t } = useT();
  const { money } = useMoney();
  const pricing = usePricing();
  const firstStep = [...(pricing?.tiers ?? [])].sort((a, b) => a.minPairs - b.minPairs)[0];
  const key: Shelf = category ?? "ALL";
  const [params, setParams] = useSearchParams();
  const section = params.get("section") ?? undefined;
  const cut = params.get("cut") ?? undefined;
  const size = params.get("size") ?? undefined;
  const color = params.get("color") ?? undefined;
  const sort = params.get("sort") ?? "newest";
  const inStock = params.get("inStock") === "1";
  const price = PRICE_BANDS[params.get("price") ?? ""] ? params.get("price")! : undefined;
  const band = price ? PRICE_BANDS[price] : undefined;
  const priceLabel = (b: string) => b === "low" ? t("shop.priceUnder", { price: money(4) })
    : b === "mid" ? t("shop.priceBetween", { from: money(4), to: money(7) }) : t("shop.priceFrom", { price: money(7) });
  const upTo = Math.min(MAX_PAGES - 1, Math.max(0, Number(params.get("page") ?? 0) || 0));
  const q = (params.get("q") ?? "").trim().slice(0, 80) || undefined;

  const query: CatalogQuery = { category, section, cut, size, color, q, inStock, sort, pageSize: PAGE, minPrice: band?.min, maxPrice: band?.max };
  const products = useAsync((signal) => loadUpTo(query, upTo, signal), [JSON.stringify(query), upTo]);
  const facetQuery = { category, section, cut, size, color, q, inStock, minPrice: band?.min, maxPrice: band?.max };
  const facets = useAsync((signal) => getFacets(facetQuery, signal), [JSON.stringify(facetQuery)]);

  function set(name: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    if (name !== "page") next.delete("page");
    setParams(next, { replace: name === "page", preventScrollReset: true });
  }
  const toggle = (name: string, value: string, current?: string) => set(name, current?.toLowerCase() === value.toLowerCase() ? null : value);
  const anyFilter = Boolean(section || cut || size || color || inStock || q || price);
  const total = products.data?.totalItems;
  const shown = products.data?.items.length ?? 0;
  const more = products.data ? products.data.page + 1 < products.data.totalPages && upTo + 1 < MAX_PAGES : false;

  const names = (list: FacetOption[] | undefined, slug?: string) => list?.find((o) => o.slug === slug)?.name ?? slug;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const active: Array<{ name: string; label: string }> = [
    section && { name: "section", label: names(facets.data?.section, section)! },
    cut && { name: "cut", label: names(facets.data?.cut, cut)! },
    size && { name: "size", label: t("shop.sizeIs", { size }) },
    color && { name: "color", label: facets.data?.color?.find((c) => c.name.toLowerCase() === color.toLowerCase())?.name ?? color },
    price && { name: "price", label: priceLabel(price) },
    inStock && { name: "inStock", label: t("shop.inStock") },
    q && { name: "q", label: `“${q}”` },
  ].filter(Boolean) as Array<{ name: string; label: string }>;

  return (
    <>
    <section className={`av-shelfhead av-shelfhead--${key.toLowerCase()}`} aria-labelledby="shop-title">
      <div className="av-container av-shelfhead__inner">
        <div className="av-shelfhead__copy">
          <h1 id="shop-title">{t(`shop.title.${key}` as MessageKey)}</h1>
          <p className="av-shelfhead__lead">{t(`shop.lead.${key}` as MessageKey)}</p>
          {q && (
            <p className="av-searchfor">
              <span>{t("search.resultsFor", { q })}</span>
              <button type="button" className="av-linkbtn" onClick={() => set("q", null)}>{t("search.clear")}</button>
            </p>
          )}
          <div className="av-row">
            <Link className="av-shelfhead__finder" to="/finder"><span className="av-wide">{t("fd.cta")}</span><span className="av-slim">{t("fd.short")}</span></Link>
            <Link className="av-shelfhead__finder" to="/make"><span className="av-wide">{t("make.cta")}</span><span className="av-slim">{t("make.name")}</span></Link>
          </div>
        </div>
      </div>
    </section>

    <div className="av-container av-page av-page--shop">
      <nav className="av-tabs" aria-label={t("shop.audience")}>
        <NavLink to="/shop" end>{t("height.all")}{facets.data ? <span className="av-chip__count"> {Object.values(facets.data.category).reduce((a, b) => a + b, 0)}</span> : null}</NavLink>
        {CATEGORIES.map((c) => (
          <NavLink key={c} to={CATEGORY_PATH[c]}>{t(`nav.${c.toLowerCase()}` as MessageKey)}{facets.data ? <span className="av-chip__count"> {facets.data.category[c]}</span> : null}</NavLink>
        ))}
      </nav>

      {/* On a phone the filters fold behind one button, so the socks start on the first screen; on wider screens they
          are always open. The chosen filters stay visible as tags either way. */}
      <button type="button" className="av-filtertoggle" aria-expanded={filtersOpen} aria-controls="shop-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
        <FilterIcon /> {t("shop.filters")}{active.length > 0 ? ` · ${active.length}` : ""}
      </button>
      <div className="av-shelfgrid">
      <div id="shop-filters" className={`av-filterpanel${filtersOpen ? " is-open" : ""}`}>
      {facets.data && facets.data.section.length > 0 && (
        <div className="av-occasions" role="group" aria-label={t("shop.sections")}>
          <h2 className="av-shelfbar__label">{t("shop.sections")}</h2>
          {facets.data.section.map((o) => {
            const on = section === o.slug;
            return (
              <button key={o.slug} type="button" className="av-occasion" aria-pressed={on} disabled={o.count === 0 && !on}
                onClick={() => toggle("section", o.slug, section)}>
                {SECTION_PICTURE[o.slug] && <img className="av-occasion__pic" src={`/media/products/${SECTION_PICTURE[o.slug]}-1.webp`} alt="" width={64} height={80} loading="lazy" decoding="async" />}
                <span className="av-occasion__name">{o.name}</span>
                <span className="av-occasion__count">{o.count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="av-shelfbar" role="group" aria-label={t("shop.filters")}>
        {facets.data && facets.data.cut.length > 0 && (
          <div className="av-shelfbar__group" role="group" aria-label={t("shop.cuts")}>
            <h2 className="av-shelfbar__label">{t("shop.cuts")}</h2>
            {facets.data.cut.map((o) => <Chip key={o.slug} label={o.name} count={o.count} pressed={cut === o.slug} onToggle={() => toggle("cut", o.slug, cut)}
              icon={isCut(o.slug) ? <HeightIcon cut={o.slug} /> : undefined} />)}
          </div>
        )}
        {facets.data?.size && facets.data.size.length > 1 && (
          <div className="av-shelfbar__group" role="group" aria-label={t("shop.sizes")}>
            <h2 className="av-shelfbar__label">{t("shop.size")}</h2>
            {facets.data.size.map((o) => (
              <button key={o.slug} type="button" className="av-sizechip" aria-pressed={size?.toLowerCase() === o.slug.toLowerCase()}
                disabled={o.count === 0} onClick={() => toggle("size", o.slug, size)} title={t("shop.countN", { n: o.count })}>{o.name}</button>
            ))}
          </div>
        )}
        {facets.data?.color && facets.data.color.length > 1 && (
          <div className="av-shelfbar__group av-swatches" role="group" aria-label={t("shop.colours")}>
            <h2 className="av-shelfbar__label">{t("shop.colours")}</h2>
            {facets.data.color.map((o) => {
              const on = color?.toLowerCase() === o.name.toLowerCase();
              return (
                <button key={o.name} type="button" className="av-swatch" aria-pressed={on} onClick={() => toggle("color", o.name, color)}
                  aria-label={`${o.name}, ${t("shop.countN", { n: o.count })}`} title={`${o.name} · ${o.count}`}
                  style={{ "--sw": o.hex ?? "#ccc" } as React.CSSProperties} />
              );
            })}
          </div>
        )}
        <div className="av-shelfbar__group" role="group" aria-label={t("shop.price")}>
          <h2 className="av-shelfbar__label">{t("shop.price")}</h2>
          {Object.keys(PRICE_BANDS).map((b) => <Chip key={b} label={priceLabel(b)} pressed={price === b} onToggle={() => toggle("price", b, price)} />)}
        </div>
        <div className="av-shelfbar__end">
          <Chip label={t("shop.inStock")} pressed={inStock} onToggle={() => set("inStock", inStock ? null : "1")} />
        </div>
      </div>
      </div>

      <div className="av-shelfmain">
      <div className="av-shelfmain__top">
        <p className="av-shelfhead__count" aria-live="polite">{total !== undefined && t(total === 1 ? "shop.count1" : "shop.count", { n: total })}</p>
        <label className="av-shelfbar__sort">
          <span className="av-visually-hidden">{t("shop.sort")}</span>
          <select className="av-select" value={sort} onChange={(e) => set("sort", e.target.value === "newest" ? null : e.target.value)} aria-label={t("shop.sort")}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
        </label>
      </div>
      {active.length > 0 && (
        <div className="av-activefilters" aria-label={t("shop.chosen")}>
          {active.map((a) => (
            <button key={a.name} type="button" className="av-activetag" onClick={() => set(a.name, null)} aria-label={t("shop.remove", { what: a.label })}>
              {a.label} <CloseIcon />
            </button>
          ))}
          <button type="button" className="av-linkbtn" onClick={() => setParams(new URLSearchParams())}>{t("shop.clear")}</button>
        </div>
      )}

      {products.loading && !products.data && <div className="av-grid-products">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Skeleton key={i} height={360} />)}</div>}
      {products.error && !products.loading && <LoadFailed message="shop.error" onRetry={products.reload} />}
      {products.data && products.data.items.length === 0 && (
        <div className="av-empty av-shelfempty">
          <h2>{t("shop.none")}</h2>
          <p className="av-lead">{anyFilter ? t("shop.noneFilter") : t("best.empty")}</p>
          {anyFilter && <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>{t("shop.clear")}</Button>}
        </div>
      )}
      {products.data && products.data.items.length > 0 && (
        <div className="av-grid-products" aria-busy={products.loading}>
          {products.data.items.map((p, i) => (
            <Fragment key={p.slug}>
              {i === 4 && firstStep && !anyFilter && (
                <Link to="/family" className="av-promo">
                  <strong>{t("shop.promo", { n: firstStep.minPairs, pct: Number(firstStep.discountPct) })}</strong>
                  <span>{t("shop.promoS")}</span>
                  <span className="av-promo__go">{t("paths.familyGo")}</span>
                </Link>
              )}
              <ProductCard product={p} to={`/products/${p.slug}`} />
            </Fragment>
          ))}
        </div>
      )}
      {products.data && total !== undefined && total > 0 && (
        <div className="av-showmore">
          <p className="av-small">{t("shop.shown", { shown, total })}</p>
          <span className="av-showmore__yarn" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, shown / total)})` }} /></span>
          {more && <Button variant="secondary" loading={products.loading} onClick={() => set("page", String(upTo + 1))}>{t("shop.more", { n: Math.min(PAGE, total - shown) })}</Button>}
        </div>
      )}

      </div>
      </div>

      <RecentlyViewed />
    </div>
    </>
  );
}
