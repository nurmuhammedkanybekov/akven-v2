import { Link } from "react-router-dom";
import { getShowcaseReviews } from "../../api/endpoints";
import { useDemoMode } from "../../components/DemoRibbon";
import { Stars } from "../../components/Stars";
import { useAsync } from "../../hooks/useAsync";
import { useT } from "../../i18n/I18n";

/**
 * A customer's words: one of the approved reviews of four or five stars, from customers who received the sock. The section only
 * exists once there is at least one. In demo mode the reviews come from the demo data, and the section says so: nobody
 * should take an example for a real customer.
 */
export function FamiliesSay() {
  const { t } = useT();
  const list = useAsync((signal) => getShowcaseReviews(6, signal), []);
  const demo = useDemoMode();
  const items = (list.data ?? []).slice(0, 1);
  if (items.length === 0) return null;
  return (
    <section className="av-front-block av-say" aria-labelledby="say-title">
      <div className="av-container">
        <h2 id="say-title">{t("say.title")}</h2>
        {demo && <p className="av-front__note">{t("say.demo")}</p>}
        <ul className="av-voices">
          {items.map((r) => (
            <li key={r.id}>
              <Stars value={r.rating} />
              <blockquote>{r.body}</blockquote>
              <p className="av-small"><strong>{r.author || t("rv.anon")}</strong> · <Link to={`/products/${r.productSlug}`}>{r.productName}</Link></p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
