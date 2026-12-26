import { Link } from "react-router-dom";
import { Button } from "../../components/Button";
import { OpenNow } from "../../components/OpenNow";
import { useT } from "../../i18n/I18n";
import { useShopInfo } from "../useShopInfo";

/** Who is behind the shop and where to find them: the family in three sentences, the stall's address and hours beside it. */
export function Family() {
  const { t } = useT();
  const stall = useShopInfo()?.pickupPoints[0];
  return (
    <section className="av-front-block av-fam" aria-labelledby="names-title">
      <div className="av-container av-fam__grid">
        <div className="av-fam__copy">
          <p className="av-eyebrow">{t("names.eyebrow")}</p>
          <h2 id="names-title">{t("names.title")}</h2>
          <p>{t("story.lead")}</p>
          <Link to="/story" className="av-fam__more">{t("names.cta")}</Link>
        </div>
        <div className="av-fam__stall">
          <p className="av-eyebrow">{t("dordoi.eyebrow")}</p>
          <h3>{t("dordoi.title")}</h3>
          {stall && <OpenNow point={stall} />}
          <p>{t("dordoi.lead")}</p>
          <Button to="/visit" variant="secondary">{t("dordoi.visit")}</Button>
        </div>
      </div>
    </section>
  );
}
