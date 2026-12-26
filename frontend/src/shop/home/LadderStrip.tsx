import { useT } from "../../i18n/I18n";
import { usePricing } from "../useShopInfo";

/**
 * The collection price, said once and plainly where people are choosing: mix any socks, and every pair costs less
 * from the first step up. The steps are the shop's own; the server applies them at checkout.
 */
export function LadderStrip() {
  const { t } = useT();
  const tiers = [...(usePricing()?.tiers ?? [])].sort((a, b) => a.minPairs - b.minPairs);
  if (tiers.length === 0) return null;
  return (
    <section className="av-steps" aria-labelledby="ladderstrip-title">
      <div className="av-container av-steps__grid">
        <div>
          <h2 id="ladderstrip-title">{t("ls.title")}</h2>
          <p>{t("ls.lead")}</p>
        </div>
        <ol>
          {tiers.map((x) => (
            <li key={x.minPairs}>
              <strong className="av-num">−{Number(x.discountPct)}%</strong>
              <span>{t("ls.step", { n: x.minPairs })}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
