import { Link } from "react-router-dom";
import { OpenNow } from "../../components/OpenNow";
import { useT } from "../../i18n/I18n";
import { useShopInfo } from "../useShopInfo";

/** Who is behind the shop and where to find them, said once and quietly: the family, the container, whether it is open now. */
export function Family() {
  const { t } = useT();
  const stall = useShopInfo()?.pickupPoints[0];
  return (
    <section className="av-fam" aria-labelledby="names-title">
      <div className="av-container av-fam__in">
        <h2 id="names-title">{t("names.title")}</h2>
        <p>{t("story.lead")}</p>
        <div className="av-fam__where">
          <strong>{t("dordoi.title")}</strong>
          {stall && <OpenNow point={stall} />}
        </div>
        <div className="av-row">
          <Link to="/story">{t("names.cta")}</Link>
          <Link to="/visit">{t("dordoi.visit")}</Link>
        </div>
      </div>
    </section>
  );
}
