import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useT } from "../../i18n/I18n";
import { upcomingHolidays } from "./GiftCalendar";

const WHO = ["him", "her", "kids"] as const;
type Who = (typeof WHO)[number];
const SHELF: Record<Who, string> = { him: "/men", her: "/women", kids: "/kids" };

/** The next gift holiday, when it is within six weeks. */
function Season() {
  const { t } = useT();
  const next = upcomingHolidays()[0];
  if (!next || next.days > 42) return null;
  const name = t(next.key);
  return (
    <p className="av-front__season">
      {next.days === 0 ? t("season.today", { name }) : next.days === 1 ? t("season.tomorrow", { name }) : t("season.in", { name, n: next.days })}
      <Link to="/gifts">{t("nav.gifts")}</Link>
    </p>
  );
}

/**
 * The first screen: a family standing in its Korean socks on a Kyrgyz shyrdak, and one sentence whose words are the way
 * into the shop. Pointing at a word leaves that person in the light while the others step back; moving the pointer over the
 * picture itself changes nothing, so it stays calm on the way to somewhere else. The picture and the outlines of the people come from one 3D scene (scripts/render3d/family.py).
 */
export function Hero() {
  const { t, lang } = useT();
  const [who, setWho] = useState<Who | null>(null);
  // On a phone each line is set as wide as the screen, so its size follows from its length.
  const letters = { "--fit": lang === "en" ? 1.9 : 1.78, "--lead": t("hero7.lead").length, "--who": WHO.reduce((n, w) => n + t(`hero7.${w}`).length, 4) } as React.CSSProperties;
  // A finger has no hover: a tap simply opens the shelf. Between two words the light waits a moment, so that going from
  // "him" to "her" passes it on instead of switching everybody on and off again; and a pointer that only crosses a word
  // on its way changes nothing.
  const wait = useRef(0);
  const turn = (to: Who | null, ms: number) => { window.clearTimeout(wait.current); wait.current = window.setTimeout(() => setWho(to), ms); };
  useEffect(() => () => window.clearTimeout(wait.current), []);
  const light = (w: Who) => ({
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") turn(w, who ? 0 : 70); },
    onPointerLeave: () => turn(null, 160),
  });
  return (
    <section className="av-front" aria-labelledby="hero-title" data-who={who ?? undefined}>
      <div className="av-front__stage">
        <picture>
          <source media="(max-width: 767px)" srcSet="/media/scenes/family-phone.webp" width={1200} height={1200} />
          <img
            src="/media/scenes/family.webp" srcSet="/media/scenes/family-1440.webp 1440w, /media/scenes/family.webp 2560w" sizes="100vw"
            alt={t("hero6.pic")} width={2560} height={980} decoding="async" {...{ fetchpriority: "high" }}
          />
        </picture>
        {WHO.map((w) => <span key={w} className={`av-front__veil av-front__veil--${w}`} aria-hidden="true" />)}
        {/* The people are links too. The same links stand in the sentence, so the keyboard and screen readers skip these. */}
        {WHO.map((w) => <Link key={w} to={SHELF[w]} className={`av-front__person av-front__person--${w}`} aria-hidden="true" tabIndex={-1} />)}
      </div>
      <div className="av-container av-front__copy">
        <h1 id="hero-title" style={letters}>
          <span className="av-front__lead">{t("hero7.lead")}</span>{" "}
          <span className="av-front__who">
            {WHO.map((w, i) => (
              <span key={w}>
                {i > 0 && " "}
                <Link to={SHELF[w]} data-w={w} {...light(w)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setWho(w); }} onBlur={() => setWho(null)}>{t(`hero7.${w}`)}</Link>
                {i < WHO.length - 1 && ","}
              </span>
            ))}
          </span>
        </h1>
        <Season />
      </div>
    </section>
  );
}
