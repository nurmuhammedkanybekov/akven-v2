import { Link } from "react-router-dom";
import { useT } from "../../i18n/I18n";
import { usePricing } from "../useShopInfo";

/** Three short notes before the footer, in words only: the price for more pairs, the sock maker, and the shop's trade side. */
export function Notes() {
  const { t } = useT();
  const tiers = [...(usePricing()?.tiers ?? [])].sort((a, b) => a.minPairs - b.minPairs);
  const steps = tiers.map((x) => `${t("ls.step", { n: x.minPairs })} −${Number(x.discountPct)}%`).join(", ");
  return (
    <section className="av-front-block" aria-label={t("notes.label")}>
      <div className="av-container av-homenotes">
        {tiers.length > 0 && (
          <div>
            <h3>{t("ls.title")}</h3>
            <p>{t("notes.pairs", { steps })}</p>
            <Link to="/family">{t("paths.familyGo")}</Link>
          </div>
        )}
        <div>
          <h3>{t("make.name")}</h3>
          <p>{t("notes.make")}</p>
          <Link to="/make">{t("notes.makeGo")}</Link>
        </div>
        <div>
          <h3>{t("biz.label")}</h3>
          <p>{t("notes.trade")}</p>
          <span className="av-row"><Link to="/wholesale">{t("biz.shopsGo")}</Link><Link to="/wholesale#gifts">{t("biz.giftsGo")}</Link></span>
        </div>
      </div>
    </section>
  );
}
