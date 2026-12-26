import { Link } from "react-router-dom";
import { useT } from "../../i18n/I18n";

/** The two other kinds of customers, after the families: shops buying by the case, companies buying gift boxes. */
export function ForBusiness() {
  const { t } = useT();
  return (
    <section className="av-front-block" aria-label={t("biz.label")}>
      <div className="av-container av-trade">
        <Link to="/wholesale" className="av-trade__card">
          <strong>{t("biz.shops")}</strong>
          <span>{t("biz.shopsText")}</span>
          <span className="av-trade__go">{t("biz.shopsGo")} <span aria-hidden="true">→</span></span>
        </Link>
        <Link to="/wholesale#gifts" className="av-trade__card">
          <strong>{t("biz.gifts")}</strong>
          <span>{t("biz.giftsText")}</span>
          <span className="av-trade__go">{t("biz.giftsGo")} <span aria-hidden="true">→</span></span>
        </Link>
      </div>
    </section>
  );
}
