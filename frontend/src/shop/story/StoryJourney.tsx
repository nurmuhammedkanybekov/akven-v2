import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";

const YEARS: Array<{ when: MessageKey; what: MessageKey }> = [
  { when: "tl.1w", what: "tl.1" },
  { when: "tl.2w", what: "tl.2" },
  { when: "tl.3w", what: "tl.3" },
  { when: "tl.4w", what: "tl.4" },
];

/**
 * The story told in time and in space: the family's years at Dordoi, and the journey of one pair from the mill in
 * Korea to the customer.
 */
export function StoryJourney() {
  const { t } = useT();
  return (
    <>
      <section className="av-block av-tl" aria-labelledby="tl-title" data-reveal>
        <div className="av-container">
          <h2 id="tl-title">{t("tl.title")}</h2>
          <ol className="av-tl__list">
            {YEARS.map((y, i) => (
              <li key={y.when} style={{ "--i": i } as React.CSSProperties}>
                <span className="av-tl__when">{t(y.when)}</span>
                <p>{t(y.what)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="av-block av-journey" aria-labelledby="journey-title" data-reveal>
        <div className="av-container">
          <h2 id="journey-title">{t("jr.title")}</h2>
          <div className="av-journey__route">
            <ol className="av-journey__stops">
              {[1, 2, 3, 4].map((n, i) => (
                <li key={n} style={{ "--i": i } as React.CSSProperties}>
                  <strong>{t(`jr.${n}` as MessageKey)}</strong>
                  <span className="av-small">{t(`jr.${n}s` as MessageKey)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}
