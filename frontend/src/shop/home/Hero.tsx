import { Link } from "react-router-dom";
import { Button } from "../../components/Button";
import { useT } from "../../i18n/I18n";
import { upcomingHolidays } from "./GiftCalendar";

/** The next gift holiday, when it is within six weeks: one quiet line under the buttons. */
function Season() {
  const { t } = useT();
  const next = upcomingHolidays()[0];
  if (!next || next.days > 42) return null;
  return (
    <Link to="/gifts" className="av-front__season">
      {next.days === 0 ? t("season.today", { name: t(next.key) }) : t("season.in", { name: t(next.key), n: next.days })} <span aria-hidden="true">→</span>
    </Link>
  );
}

/**
 * The first screen: what the shop sells, large, and one way in. The picture is a 3D render of socks from the catalogue
 * (scripts/render3d) on a transparent ground, so it lies directly on the page instead of in a frame.
 */
export function Hero() {
  const { t } = useT();
  return (
    <section className="av-front" aria-labelledby="hero-title">
      <div className="av-container av-front__grid">
        <div className="av-front__copy">
          <p className="av-eyebrow">{t("hero6.eyebrow")}</p>
          <h1 id="hero-title">{t("hero6.title1")} {t("hero6.title2")}</h1>
          <p className="av-front__lead">{t("hero6.lead")}</p>
          <div className="av-row">
            <Button to="/shop" size="lg">{t("hero6.shop")}</Button>
            <Season />
          </div>
        </div>
        <img className="av-front__pic" src="/media/scenes/hero.webp" alt="" width={1500} height={1300} fetchPriority="high" />
      </div>
    </section>
  );
}
