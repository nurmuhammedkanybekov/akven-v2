import { Link } from "react-router-dom";
import { Button } from "../../components/Button";
import { useT } from "../../i18n/I18n";
import { upcomingHolidays } from "./GiftCalendar";
import { SockWall } from "./SockWall";

/** The next gift holiday, when it is within six weeks: one quiet line beside the button. */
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

/** The first screen is the stall itself: its socks hang from the top of the page, and the shop says in one line what it is. */
export function Hero() {
  const { t } = useT();
  return (
    <section className="av-front" aria-labelledby="hero-title">
      <SockWall />
      <div className="av-container av-front__copy">
        <h1 id="hero-title">{t("hero6.title1")} {t("hero6.title2")}</h1>
        <div>
          <p>{t("hero6.lead")}</p>
          <div className="av-row">
            <Button to="/shop" size="lg">{t("hero6.shop")}</Button>
            <Season />
          </div>
        </div>
      </div>
    </section>
  );
}
