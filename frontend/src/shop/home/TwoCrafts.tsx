import { Button } from "../../components/Button";
import { useT } from "../../i18n/I18n";

/**
 * Korea and Kyrgyzstan: Korea wraps gifts in bojagi (cloth sewn from patches), Kyrgyzstan lays shyrdak (felt cut into
 * ram's horns). Between them the route a pair travels, about 4,400 km from the mills to the stall. The two cloths are 3D pictures (scripts/render3d/crafts.py). And one word in both
 * languages: 양말 and байпак both mean socks.
 */
export function TwoCrafts({ story = false }: { story?: boolean }) {
  const { t } = useT();
  return (
    <section className="av-block av-crafts" aria-labelledby="crafts-title" data-reveal>
      <div className="av-container av-crafts__inner">
        <header className="av-crafts__head">
          <h2 id="crafts-title">{t("crafts.title")}</h2>
          <p className="av-lead">{t("crafts.lead")}</p>
        </header>
        <div className="av-crafts__row">
          <figure className="av-crafts__cloth">
            <img src="/media/scenes/bojagi.webp" alt="" width={842} height={846} loading="lazy" decoding="async" />
            <figcaption><span lang="ko" className="av-crafts__word">보자기</span>{t("crafts.bojagi")}</figcaption>
          </figure>
          <div className="av-crafts__route" aria-hidden="true">
            <span className="av-crafts__city">{t("crafts.from")}</span>
            <div className="av-crafts__track">
              <svg viewBox="0 0 300 60" preserveAspectRatio="none"><path d="M4 52C80 4 220 4 296 52" /></svg>
            </div>
            <span className="av-crafts__city">{t("crafts.to")}</span>
            <span className="av-crafts__km">{t("crafts.km")}</span>
          </div>
          <figure className="av-crafts__cloth">
            <img src="/media/scenes/shyrdak.webp" alt="" width={818} height={800} loading="lazy" decoding="async" />
            <figcaption><span lang="ky" className="av-crafts__word">шырдак</span>{t("crafts.shyrdak")}</figcaption>
          </figure>
        </div>
        <p className="av-crafts__socks">
          <span lang="ko">양말</span> <span className="av-muted">(yangmal)</span> · <span lang="ky">байпак</span> <span className="av-muted">(baypak)</span> — {t("crafts.socks")}
        </p>
        {!story && <Button to="/story" variant="secondary">{t("crafts.cta")}</Button>}
      </div>
    </section>
  );
}
