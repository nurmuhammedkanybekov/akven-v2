import { Link } from "react-router-dom";
import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";

/** The compartments of the picture from left to right; on a phone two by two, in the same order. */
const SECTIONS = ["classic", "casual", "sport", "thermal", "home", "heritage"] as const;
const WHO = [{ to: "/men", key: "him" }, { to: "/women", key: "her" }, { to: "/kids", key: "kids" }, { to: "/gifts", key: "gifts" }] as const;

/**
 * The stall's shelf, one compartment of folded socks for each section of the shop; every compartment is the way into
 * its section. The picture is a 3D scene (scripts/render3d/shelf.py), and the links lie over it in its own proportions.
 */
export function Shelf() {
  const { t } = useT();
  return (
    <section className="av-front-block av-front-block--shelf" aria-labelledby="shelf-title">
      <div className="av-container">
        <header className="av-shelfhead2">
          <h2 id="shelf-title">{t("shelf.title")}</h2>
          <nav aria-label={t("cats2.title")}>
            {WHO.map((w) => <Link key={w.key} to={w.to}>{t(`cats2.${w.key}` as MessageKey)}</Link>)}
          </nav>
        </header>
        <div className="av-shelf6">
          <picture>
            <source media="(max-width: 767px)" srcSet="/media/scenes/shelf-phone.webp" width={1200} height={2022} />
            <img src="/media/scenes/shelf.webp" srcSet="/media/scenes/shelf-1440.webp 1440w, /media/scenes/shelf.webp 2560w" sizes="(min-width: 1400px) 1320px, 94vw"
              alt="" width={2560} height={669} loading="lazy" decoding="async" />
          </picture>
          <ul>
            {SECTIONS.map((s) => (
              <li key={s}>
                <Link to={`/shop?section=${s}`} className="av-shelf6__go">
                  <strong>{t(`shelf.${s}` as MessageKey)}</strong>
                  <span>{t(`shelf.${s}S` as MessageKey)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
