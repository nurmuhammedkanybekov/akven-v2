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

/** The first screen: one pair, one line, and the way to the shelves. The pair is the shop's own oimo crew. */
export function Hero() {
  const { t } = useT();
  return (
    <section className="av-front" aria-labelledby="hero-title">
      <Link to="/products/oimo-crew" className="av-front__pic" aria-label={t("hero6.pic")}>
        <img src="/media/scenes/hero.webp" alt="" width={1619} height={1164} decoding="async" {...{ fetchpriority: "high" }} />
      </Link>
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
