import { getBestsellers } from "../api/endpoints";
import { ProductCard } from "../components/ProductCard";
import { useAsync } from "../hooks/useAsync";
import { loadSockSpecs } from "./fitting/specs";
import { inColours } from "./home/Bestsellers";
import { useT } from "../i18n/I18n";

/**
 * Four socks people buy most. On an empty bag and an empty saved list it gives the next step instead of a dead end; under a full bag it
 * helps to reach the next price (title) and leaves out what is already in there (except).
 */
export function PopularRow({ title, except = [] }: { title?: string; except?: string[] }) {
  const { t } = useT();
  const best = useAsync((signal) => getBestsellers(null, 12, signal), []);
  const specs = useAsync(() => loadSockSpecs(), []);
  const items = (best.data?.items ?? []).filter((p) => !except.includes(p.slug)).slice(0, 4);
  if (items.length === 0 || specs.loading) return null;
  return (
    <section className="av-fillbox" aria-labelledby="fill-title">
      <h2 id="fill-title">{title ?? t((best.data?.sold ?? 0) >= 4 ? "best2.title" : "best2.titleNew")}</h2>
      <div className="av-grid-products av-rail av-fillbox__grid">
        {inColours(items, specs.data).map(({ product: p, hex }) => <ProductCard key={p.slug} product={p} to={`/products/${p.slug}${hex ? `?colour=${hex.slice(1)}` : ""}`} />)}
      </div>
    </section>
  );
}
