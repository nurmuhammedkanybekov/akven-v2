import { Button } from "../components/Button";
import { useT } from "../i18n/I18n";
import { useNoIndex } from "../hooks/usePageMeta";
import { Bestsellers } from "../shop/home/Bestsellers";

/** Nothing at this address: a page, a product that left the shelf, or an order that is not this customer's. */
export function NotFoundPage({ kind = "page" }: { kind?: "page" | "product" | "order" }) {
  const { t } = useT();
  useNoIndex();
  return (
    <>
      <div className="av-container av-page av-lost">
        <h1>{t(kind === "product" ? "nf.product" : kind === "order" ? "nf.order" : "nf.page")}</h1>
        <p className="av-lead">{t("nf.lead")}</p>
        <div className="av-row"><Button to="/shop">{t("nf.browse")}</Button><Button to="/" variant="secondary">{t("nf.back")}</Button></div>
      </div>
      {kind !== "order" && <Bestsellers />}
    </>
  );
}
