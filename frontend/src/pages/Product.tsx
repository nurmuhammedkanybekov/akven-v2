import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { MAX_PER_LINE, useCart } from "../cart/CartContext";
import { QuantityStepper } from "../components/QuantityStepper";
import { useToast } from "../components/Toast";
import { getProduct, listProducts } from "../api/endpoints";
import { ApiError } from "../api/client";
import type { ProductDetail } from "../api/types";
import { Skeleton } from "../components/Alert";
import { StockBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { NegotiationChat } from "../components/NegotiationChat";
import { Price } from "../components/Price";
import { SizeFinder } from "../components/SizeFinder";
import { NotifyMe } from "../components/NotifyMe";
import { ProductImage, stageFor } from "../components/ProductImage";
import { ProductCard } from "../components/ProductCard";
import { LookCloser, SharpImage } from "../components/LookCloser";
import { ZoomIcon, HeartIcon, PinIcon, StackIcon, TruckIcon } from "../components/icons";
import { useSaved } from "../shop/useSaved";
import { rememberViewed } from "../shop/useViewed";
import { useAsync } from "../hooks/useAsync";
import { useSteadyImage } from "../hooks/useSteadyImage";
import { LoadFailed } from "../components/LoadFailed";
import { useJsonLd, usePageDescription } from "../hooks/usePageMeta";
import { RecentlyViewed } from "../shop/RecentlyViewed";
import { usePageTitle } from "../hooks/usePageTitle";
import { useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/en";
import { usePricing, useShopInfo } from "../shop/useShopInfo";
import { useVariantChoice } from "../shop/useVariantChoice";
import { CATEGORY_PATH, productMeta } from "../lib/labels";
import type { SockPreview } from "../lib/morph";
import { NotFoundPage } from "./NotFound";
import { flyToBag } from "../lib/flyToBag";
import { Reviews } from "../components/Reviews";
import { PriceLadder } from "../components/PriceLadder";
import { getMatching } from "../api/endpoints";
import { SparkIcon } from "../components/icons";
import { categoryFor, useFamily } from "../shop/family";
import { openStatus, weekdayNames } from "../lib/hours";
import type { SockCut } from "../brand/SockArt";
import { CUTS } from "../shop/fitting/FittingRoom";
import { FittingDialog } from "../shop/fitting/FittingDialog";

export function ProductPage() {
  const { slug = "" } = useParams();
  // Each sock starts afresh: nothing of the one before (its picture, the amount) stays on the page for a moment.
  return <OneProduct key={slug} slug={slug} />;
}

/** While the sock loads: the picture and the name the shelf already had, in the places where they will stay. */
function Arriving({ slug }: { slug: string }) {
  const { t } = useT();
  const given = (useLocation().state as { preview?: SockPreview } | null)?.preview;
  const preview = given?.slug === slug ? given : null;
  return (
    <div className="av-container av-page" role="status" aria-label={t("crash.loading")}>
      <div className="av-crumbs" aria-hidden="true">&nbsp;</div>
      <div className="av-pdp">
        <div className="av-pdp__gallery"><div className="av-pdp__main">{preview?.image ? <ProductImage image={{ url: preview.image, alt: "" }} eager /> : <Skeleton height="100%" />}</div></div>
        <div className="av-pdp__info">
          <span className="av-eyebrow">&nbsp;</span>
          <div className="av-pdp__titlerow">{preview ? <p className="av-pdp__title">{preview.name}</p> : <Skeleton width="60%" height={44} />}</div>
          <Skeleton width={110} height={28} />
          <Skeleton height={96} />
          <Skeleton height={56} />
        </div>
      </div>
    </div>
  );
}

function OneProduct({ slug }: { slug: string }) {
  const product = useAsync(() => getProduct(slug), [slug]);
  if (product.loading && !product.data) return <Arriving slug={slug} />;
  if (product.error instanceof ApiError && product.error.status === 404) return <NotFoundPage kind="product" />;
  if (product.error) return <div className="av-container av-page"><LoadFailed message="pdp.loadError" onRetry={product.reload} /></div>;
  if (!product.data) return <Arriving slug={slug} />;
  return <ProductView product={product.data} />;
}

function ProductView({ product }: { product: ProductDetail }) {
  const { t } = useT();
  const pricing = usePricing();
  const saved = useSaved();
  const isSaved = saved.has(product.slug);
  usePageTitle(product.name);
  const minPrice = product.variants.length ? Math.min(...product.variants.map((v) => v.price)) : null;
  usePageDescription(product.description ? `${product.name}: ${product.description}` : product.name);
  useJsonLd("product-ld", productLd(product));
  useEffect(() => { rememberViewed({ slug: product.slug, name: product.name, image: product.images[0]?.url ?? null, price: minPrice }); }, [product.slug, product.name, product.images, minPrice]);
  const variants = product.variants;
  const [search] = useSearchParams();
  const colourParam = search.get("colour");
  const { current, colors, sizes, packs, pick, label, images } = useVariantChoice(product, colourParam && /^[0-9a-fA-F]{6}$/.test(colourParam) ? `#${colourParam}` : null);
  // "?try=1" (from quick view) opens the fitting room straight away.
  const [fitting, setFitting] = useState(() => search.get("try") === "1");
  const cut = product.cut?.slug as SockCut | undefined;
  const canTry = !!cut && CUTS.includes(cut) && product.category !== "BUNDLES";
  const [imageIndex, setImageIndex] = useState(0);
  const [looking, setLooking] = useState(false);
  // A new colour starts on its first picture.
  useEffect(() => { setImageIndex(0); }, [current?.color]);
  const [quantity, setQuantity] = useState(1);
  const cart = useCart();
  // The sticky bar at the bottom shows once the main "Add to bag" has scrolled out of view.
  const buyRef = useRef<HTMLDivElement>(null);
  const [buyHidden, setBuyHidden] = useState(false);
  useEffect(() => {
    const el = buyRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setBuyHidden(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  function addToBag() {
    if (!current) return;
    flyToBag(document.querySelector(".av-pdp__main img"));
    cart.add({ sku: current.sku, productSlug: product.slug, productName: product.name, variantLabel: label(current),
      colorHex: current.colorHex, imageUrl: images[0]?.url ?? null, unitPrice: current.price }, Math.min(quantity, current.availableQty), current.availableQty);
  }
  const toast = useToast();

  const given = (useLocation().state as { preview?: SockPreview } | null)?.preview;
  const image = images[Math.min(imageIndex, images.length - 1)];
  const onShow = useSteadyImage(image, given?.slug === product.slug ? given.image : null);
  const details: Array<[MessageKey, string | null]> = [["pdp.fabric", product.fabricComposition], ["pdp.quality", product.quality], ["pdp.madeIn", product.origin], ["pdp.care", product.care]];

  return (
    <div className="av-container av-page">
      {canTry && fitting && (
        <FittingDialog onClose={() => setFitting(false)}
          initial={{ slug: product.slug, cut: cut!, hex: current?.colorHex ?? null, category: product.category, product: {
            slug: product.slug, name: product.name, category: product.category, section: product.section, cut: product.cut, collection: null,
            minPrice, inStock: variants.some((v) => v.availableQty > 0), variantCount: variants.length, image: product.images[0] ?? null,
            colors: colors.map((c) => c.colorHex).filter((h): h is string => !!h) } }} />
      )}
      {looking && image && <LookCloser url={image.url} alt={image.alt} name={product.name} onClose={() => setLooking(false)} />}
      <nav className="av-crumbs" aria-label={t("pdp.crumbs")}>
        <Link to={CATEGORY_PATH[product.category]}>{t(`nav.${product.category.toLowerCase()}` as MessageKey)}</Link>
        {product.section && <><span aria-hidden="true">/</span><Link to={`${CATEGORY_PATH[product.category]}?section=${product.section.slug}`}>{product.section.name}</Link></>}
      </nav>
      <div className="av-pdp">
        <div className="av-pdp__gallery">
          <div className="av-pdp__main">
            <ProductImage image={onShow} eager />
            {image && onShow?.url === image.url && <SharpImage key={`sharp-${image.url}`} url={image.url} />}
            {image && (
              <button type="button" className="av-pdp__open" aria-label={t("pdp.zoom")} onClick={() => setLooking(true)}><span aria-hidden="true"><ZoomIcon /></span></button>
            )}
            {canTry && (
              <button type="button" className="av-pdp__try" onClick={() => setFitting(true)}>
                <span className="av-pdp__tryicon" aria-hidden="true" />{t("fr.try")}
              </button>
            )}
          </div>
          {images.length > 1 && (
            <div className="av-pdp__thumbs" role="group" aria-label={t("pdp.photos")}>
              {images.map((img, i) => (
                <button key={img.url} type="button" className="av-pdp__thumb" aria-pressed={i === imageIndex} aria-label={t("pdp.photoN", { n: i + 1, alt: img.alt })} onClick={() => setImageIndex(i)}>
                  <img src={img.url} alt="" width={96} height={120} loading="lazy" data-stage={stageFor(img.url)} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="av-pdp__info">
          <span className="av-eyebrow">{productMeta(product, t(`nav.${product.category.toLowerCase()}` as MessageKey))}</span>
          <div className="av-pdp__titlerow">
            <h1 className="av-pdp__title">{product.name}</h1>
            <button type="button" className={`av-save av-save--inline${isSaved ? " is-on" : ""}`} aria-pressed={isSaved}
              aria-label={t(isSaved ? "save.remove" : "save.add", { name: product.name })}
              onClick={() => saved.toggle({ slug: product.slug, name: product.name, image: product.images[0]?.url ?? null, price: minPrice })}>
              <HeartIcon />
            </button>
          </div>
          {current ? <Price amount={current.price} large /> : <Price amount={null} />}
          {(product.pairsSoldThisWeek ?? 0) >= 5 && (
            <p className="av-hot"><SparkIcon /> {t("pdp.soldWeek", { n: product.pairsSoldThisWeek! })}</p>
          )}
          {product.description && <p className="av-lead">{product.description}</p>}

          {variants.length === 0 && <p className="av-small">{t("pdp.noVariants")}</p>}

          {current && colors.length > 0 && colors.some((c) => c.color) && (
            <fieldset className="av-option">
              <legend className="av-label">{t("pdp.colour")}: <strong>{current.color ?? t("pdp.standard")}</strong></legend>
              <div className="av-row">
                {colors.map((c) => (
                  <button key={`${c.color}${c.colorHex}`} type="button" className="av-colorchoice" aria-pressed={c.color === current.color && c.colorHex === current.colorHex}
                          aria-label={c.color ?? "Colour"} title={c.color ?? ""} onClick={() => pick({ color: c.color, colorHex: c.colorHex })}>
                    <span style={{ background: c.colorHex ?? "var(--surface-2)" }} />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset className="av-option">
              <legend className="av-label">{t("pdp.size")}</legend>
              <div className="av-row">
                {sizes.map((s) => <Chip2 key={s} label={s} pressed={current?.size === s} onClick={() => pick({ size: s })} />)}
              </div>
            </fieldset>
          )}
          {packs.length > 1 && (
            <fieldset className="av-option">
              <legend className="av-label">{t("pdp.pack")}</legend>
              <div className="av-row">
                {packs.map((p) => <Chip2 key={p} label={p === 1 ? t("pdp.pairs1") : t("pdp.pairsN", { n: p })} pressed={current?.packSize === p} onClick={() => pick({ packSize: p })} />)}
              </div>
            </fieldset>
          )}

          {current && (
            <div className="av-row">
              <StockBadge available={current.availableQty} status={current.stockStatus} restockInDays={current.restockInDays} />
              {current.casePairs && <span className="av-small">{t("pdp.case", { n: current.casePairs })}</span>}
            </div>
          )}
          <div className="av-stack av-pdp__buy" ref={buyRef}>
            <div className="av-pdp__buyrow">
              {current && current.availableQty > 0 && (
                <QuantityStepper value={Math.min(quantity, current.availableQty)} max={Math.min(MAX_PER_LINE, current.availableQty)} label={t("pdp.quantity")} onChange={setQuantity} />
              )}
              <Button size="lg" block disabled={!current || current.availableQty <= 0} onClick={addToBag}>
                {current && current.availableQty <= 0 ? t("pdp.soldOut") : t("pdp.add")}
              </Button>
            </div>
            {current && current.availableQty <= 0 && <NotifyMe sku={current.sku} />}
            {cart.count > 0 && <p className="av-small"><Link to="/cart">{t("pdp.viewBag", { n: cart.count })}</Link></p>}
          </div>
          <ul className="av-promises">
            <li><PinIcon /><span>{t("pdp.p1")} <PickupWhen /></span></li>
            <li><TruckIcon /><span>{t("pdp.p2")}</span></li>
            <li><StackIcon /><span>{t("pdp.p3")}</span></li>
          </ul>

          <FamilyFits category={product.category} />
          {current && current.availableQty > 0 && typeof document !== "undefined" && createPortal(
            <div className={`av-stickybuy${buyHidden ? " is-on" : ""}`} aria-hidden={!buyHidden}>
              <span className="av-stickybuy__img"><ProductImage image={images[0] ? { ...images[0], alt: "" } : null} /></span>
              <span className="av-stickybuy__text"><strong>{product.name}</strong><span className="av-small av-muted">{label(current)}</span></span>
              <Price amount={current.price} />
              <Button onClick={addToBag} tabIndex={buyHidden ? 0 : -1}>{t("pdp.add")}</Button>
            </div>,
            document.body,
          )}

          <div className="av-accordion">
            <SizeFinder />
            <details open>
              <summary>{t("pdp.details")}</summary>
              <dl className="av-specs">
                {details.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="av-eyebrow">{t(k)}</dt><dd>{v}</dd></div>)}
              </dl>
            </details>
            <details>
              <summary>{t("pdp.shipping")}</summary>
              <p>{t("visit.pickup2")} {t("visit.pickup3")}</p>
              <p>{t("visit.delivery")}</p>
            </details>
            <details>
              <summary>{t("pdp.collections")}</summary>
              <p>{t("box.lead")}</p>
            </details>
          </div>
        </div>
      </div>
      {current && current.availableQty > 0 && (
        <div className="av-pdp__more">
        {current && pricing && pricing.tiers.length > 0 && current.availableQty > 0 && (
          <PriceLadder pricing={pricing} variant={current} onAdd={(packs) => {
            flyToBag(document.querySelector(".av-pdp__main img"));
            cart.add({ sku: current.sku, productSlug: product.slug, productName: product.name, variantLabel: label(current),
              colorHex: current.colorHex, imageUrl: images[0]?.url ?? null, unitPrice: current.price }, Math.min(packs, current.availableQty), current.availableQty);
          }} />
        )}
        {current && current.availableQty > 0 && (
          <NegotiationChat sku={current.sku} quantity={Math.min(quantity, current.availableQty)} onAccept={(offer, offeredQty) => {
            const qty = Math.min(offeredQty, current.availableQty);
            cart.add({ sku: current.sku, productSlug: product.slug, productName: product.name, variantLabel: label(current),
              colorHex: current.colorHex, imageUrl: images[0]?.url ?? null, unitPrice: offer.offerPrice, negotiationSessionId: offer.sessionId }, qty, current.availableQty);
            toast(t("pdp.addedAt", { pct: offer.validatedDiscountPct }));
          }} />
        )}
        </div>
      )}
      <MatchFamily product={product} />
      <Reviews slug={product.slug} />
      <MoreLikeThis product={product} />
      <RecentlyViewed except={product.slug} />
    </div>
  );
}

/** Who in the signed-in customer's saved family this shelf is for, so the right size is picked without looking it up. */
function FamilyFits({ category }: { category: ProductDetail["category"] }) {
  const { t } = useT();
  const { members } = useFamily();
  const fits = (members ?? []).filter((m) => categoryFor(m) === category);
  if (fits.length === 0) return null;
  const names = fits.map((m) => `${m.name || t(`family.${m.role}` as MessageKey)} (${m.shoeSize})`).join(", ");
  return <p className="av-fits"><span aria-hidden="true">♥</span> {t("pdp.fits", { names })}</p>;
}

/** When an order could be collected: today while the stall is open, otherwise when it opens next. */
function PickupWhen() {
  const { t, lang } = useT();
  const point = useShopInfo()?.pickupPoints[0];
  if (!point) return null;
  const s = openStatus(point);
  if (s.kind === "open") return <strong className="av-pickupwhen">{t("pdp.collectToday", { time: s.closes })}</strong>;
  if (s.kind === "closed") {
    const when = s.inDays === 0 ? t("pdp.today") : s.inDays === 1 ? t("pdp.tomorrow") : weekdayNames(lang)[s.day];
    return <strong className="av-pickupwhen">{t("pdp.collectFrom", { when, time: s.opens })}</strong>;
  }
  return null;
}

/**
 * The same design for the rest of the family: the products of this collection on the other shelves (men, women,
 * kids), so a family can wear the same socks. Hidden when the design has no family.
 */
function MatchFamily({ product }: { product: ProductDetail }) {
  const { t } = useT();
  const match = useAsync((signal) => getMatching(product.slug, signal), [product.slug]);
  const items = match.data ?? [];
  if (items.length === 0) return null;
  return (
    <section className="av-block av-match" aria-labelledby="match-title">
      <header className="av-block__head">
        <span className="av-eyebrow">{product.collection}</span>
        <h2 id="match-title">{t("pdp.match")}</h2>
        <p className="av-small">{t("pdp.matchS")}</p>
      </header>
      <div className="av-grid-products av-rail">{items.slice(0, 4).map((p, i) => <ProductCard key={p.slug} product={p} to={`/products/${p.slug}`} tint={((i + 1) % 6) + 1} />)}</div>
    </section>
  );
}

/** More from the same shelf, so a family can fill the set without going back to the catalogue. */
function MoreLikeThis({ product }: { product: ProductDetail }) {
  const { t } = useT();
  const more = useAsync((signal) => listProducts({ category: product.category, pageSize: 5, inStock: true }, signal), [product.category]);
  const items = (more.data?.items ?? []).filter((p) => p.slug !== product.slug).slice(0, 4);
  if (items.length === 0) return null;
  return (
    <section className="av-block" aria-labelledby="more-title">
      <header className="av-block__head"><h2 id="more-title">{t("pdp.more")}</h2></header>
      <div className="av-grid-products av-rail">{items.map((p, i) => <ProductCard key={p.slug} product={p} to={`/products/${p.slug}`} tint={((i + 3) % 6) + 1} />)}</div>
    </section>
  );
}

function Chip2({ label, pressed, onClick }: { label: string; pressed: boolean; onClick: () => void }) {
  return <button type="button" className="av-chip" aria-pressed={pressed} onClick={onClick}>{label}</button>;
}

/** The sock as schema.org Product data, for search results that show the price and whether it is in stock. */
function productLd(p: ProductDetail): object | null {
  if (!p.variants.length) return null;
  const prices = p.variants.map((v) => v.price);
  const origin = window.location.origin;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description ?? undefined,
    image: p.images.map((i) => new URL(i.url, origin).href),
    brand: { "@type": "Brand", name: "AK&VEN" },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: p.variants.length,
      availability: p.variants.some((v) => v.availableQty > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${origin}/products/${p.slug}`,
    },
  };
}
