import { useSearchParams } from "react-router-dom";
import { Maker } from "../shop/make/Maker";
import { fromQuery, toQuery } from "../shop/make/design";
import { useMemo } from "react";

/** The sock maker on a page of its own; the design lives in the address, so a link shows the same sock to someone else. */
export function MakePage() {
  const [query, setQuery] = useSearchParams();
  const design = useMemo(() => fromQuery(query), [query]);
  return <Maker heading="h1" design={design} onChange={(d) => setQuery(toQuery(d), { replace: true, preventScrollReset: true })} />;
}
