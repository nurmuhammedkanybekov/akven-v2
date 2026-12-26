import { Link } from "react-router-dom";
import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";

const SHELVES = [
  { to: "/men", key: "him", img: "/media/scenes/men.webp" },
  { to: "/women", key: "her", img: "/media/scenes/women.webp" },
  { to: "/kids", key: "kids", img: "/media/scenes/kids.webp" },
  { to: "/gifts", key: "gifts", img: "/media/products/heritage-box-1.webp" },
] as const;

/** Shop by who it is for: four large pictures of socks from each shelf, with nothing else on them. */
export function Shelves() {
  const { t } = useT();
  return (
    <section className="av-front-block" aria-labelledby="cats-title">
      <div className="av-container">
        <h2 id="cats-title">{t("cats2.title")}</h2>
        <div className="av-shelves">
          {SHELVES.map((s) => (
            <Link key={s.key} to={s.to} className={`av-shelfcard av-shelfcard--${s.key}`}>
              <span className="av-shelfcard__pic"><img src={s.img} alt="" width={640} height={800} loading="lazy" decoding="async" /></span>
              <span className="av-shelfcard__name">{t(`cats2.${s.key}` as MessageKey)}</span>
              <span className="av-shelfcard__go">{t(`cats2.${s.key}Go` as MessageKey)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
