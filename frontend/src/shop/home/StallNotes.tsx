import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";

const NOTES: Array<{ text: MessageKey; by: MessageKey }> = [
  { text: "notes.1", by: "notes.byV" },
  { text: "notes.2", by: "notes.byV" },
  { text: "notes.3", by: "notes.byA" },
  { text: "notes.4", by: "notes.byUs" },
  { text: "notes.5", by: "notes.byA" },
];

/**
 * Notes from the stall: the advice the family gives at the counter, in their own words, each with the name of who gives it.
 */
export function StallNotes() {
  const { t } = useT();
  return (
    <section className="av-block av-notes" aria-labelledby="notes-title" data-reveal>
      <div className="av-container">
        <header className="av-notes__head">
          <h2 id="notes-title">{t("notes.title")}</h2>
          <p className="av-lead">{t("notes.lead")}</p>
        </header>
        <ul className="av-notes__board">
          {NOTES.map((n) => (
            <li key={n.text} className="av-note">
              <p>{t(n.text)}</p>
              <span className="av-note__by">— {t(n.by)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
