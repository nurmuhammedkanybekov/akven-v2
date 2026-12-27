import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { MessageKey } from "../../i18n/en";
import { useT } from "../../i18n/I18n";
import { usePricing } from "../useShopInfo";
import hung from "./wall.json";
import { hangByColour, isPlain } from "./wall";

const asProduct = (slug: string) => ({ slug, image: { url: `/media/products/${slug}-1.webp`, alt: "", color: null } });

/** About forty of the shop's crew socks, each design once, in the wall's order of colours. */
function railSocks() {
  const seen = new Set<string>();
  const all = Object.entries(hung as unknown as Record<string, [number, number]>).filter(([slug, [, h]]) => {
    const design = slug.split("-")[0];
    if (h !== 443 || seen.has(design) || isPlain(asProduct(slug))) return false;
    seen.add(design);
    return true;
  }).map(([slug]) => asProduct(slug));
  return hangByColour(all).slice(0, 40).map((p) => p.slug);
}

/**
 * The collection price as something to try: pull the slider and the rail fills with socks while the price of every pair
 * falls. The steps are the shop's own; the server applies them at checkout.
 */
export function PairRail() {
  const { t } = useT();
  const tiers = [...(usePricing()?.tiers ?? [])].sort((a, b) => a.minPairs - b.minPairs);
  const socks = useMemo(railSocks, []);
  // The first pairs already show every colour; each new one is hung in its place between the others.
  const order = useMemo(() => Array.from({ length: 200 }, (_, i) => (i * 0.61803399) % 1), []);
  const [n, setN] = useState(24);
  if (tiers.length === 0) return null;
  const most = tiers[tiers.length - 1].minPairs;
  const now = tiers.filter((x) => x.minPairs <= n).pop();
  const next = tiers.find((x) => x.minPairs > n);
  const pct = (v: number | string) => `−${Number(v)}%`;
  const hint = next ? t("rail.next", { n: next.minPairs - n, pct: pct(next.discountPct) }) : t("rail.top");
  return (
    <section className="av-rail" aria-labelledby="rail-title">
      <div className="av-container av-rail__head">
        <h2 id="rail-title">{t("ls.title")}</h2>
        <p>{t("ls.lead")}</p>
      </div>
      <ul className="av-rail__socks" aria-hidden="true">
        {order.slice(0, Math.min(n, most)).sort((a, b) => a - b).map((at) => (
          <li key={at}><img src={`/media/wall/${socks[Math.floor(at * socks.length)]}.webp`} alt="" width={364} height={443} loading="lazy" decoding="async" /></li>
        ))}
      </ul>
      <div className="av-container av-rail__desk">
        <p className="av-rail__n"><strong>{n}</strong><span>{t("rail.pairs")}</span></p>
        <div className="av-rail__slide">
          <input type="range" min={1} max={most} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label={t("rail.pairs")} aria-valuetext={`${n}, ${now ? pct(now.discountPct) : t("rail.usual")}`} />
          <div className="av-rail__steps">
            {tiers.map((x) => (
              <button key={x.minPairs} type="button" className={n >= x.minPairs ? "is-on" : undefined} style={{ left: `${((x.minPairs - 1) / (most - 1)) * 100}%` }}
                onClick={() => setN(x.minPairs)} aria-label={`${t("ls.step" as MessageKey, { n: x.minPairs })}: ${pct(x.discountPct)}`}>
                <b>{pct(x.discountPct)}</b><span>{x.minPairs}</span>
              </button>
            ))}
          </div>
        </div>
        <p className="av-rail__now" aria-live="polite">
          <strong>{now ? pct(now.discountPct) : t("rail.usual")}</strong>
          <span>{now ? t("rail.every") : t("rail.none")}</span>
          <span>{hint}</span>
        </p>
        <Link to="/family" className="av-rail__go">{t("paths.familyGo")}</Link>
      </div>
    </section>
  );
}
