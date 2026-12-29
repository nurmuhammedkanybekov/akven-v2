import { Link } from "react-router-dom";
import { Button } from "../../components/Button";
import { useT } from "../../i18n/I18n";
import { upcomingHolidays } from "./GiftCalendar";

/** The next gift holiday, when it is within six weeks: one quiet link beside the shelves. */
function Season() {
  const { t } = useT();
  const next = upcomingHolidays()[0];
  if (!next || next.days > 42) return null;
  return (
    <Link to="/gifts" className="av-front__season">
      {next.days === 0 ? t("season.today", { name: t(next.key) }) : t("season.in", { name: t(next.key), n: next.days })}
    </Link>
  );
}

/**
 * The first screen: a family standing in its Korean socks on a Kyrgyz shyrdak, with the headline and the three shelves
 * on the floor in front of them. The picture is a 3D render (scripts/render3d/family.py); phones get their own framing.
 */
export function Hero() {
  const { t } = useT();
  return (
    <section className="av-front" aria-labelledby="hero-title">
      <picture>
        <source media="(max-width: 767px)" srcSet="/media/scenes/family-phone.webp" width={1200} height={1740} />
        <img
          src="/media/scenes/family.webp" srcSet="/media/scenes/family-1440.webp 1440w, /media/scenes/family.webp 2560w" sizes="100vw"
          alt={t("hero6.pic")} width={2560} height={1434} decoding="async" {...{ fetchpriority: "high" }}
        />
      </picture>
      <div className="av-container av-front__copy">
        <h1 id="hero-title">{t("hero6.title1")} {t("hero6.title2")}</h1>
        <div className="av-row">
          <Button to="/women">{t("nav.women")}</Button>
          <Button to="/men">{t("nav.men")}</Button>
          <Button to="/kids">{t("nav.kids")}</Button>
        </div>
        <Season />
      </div>
    </section>
  );
}
