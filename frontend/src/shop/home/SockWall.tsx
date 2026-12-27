import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { listProducts } from "../../api/endpoints";
import type { ProductSummary } from "../../api/types";
import { useAsync } from "../../hooks/useAsync";
import { useT } from "../../i18n/I18n";
import { useMoney } from "../useMoney";
import { hangByColour, isPlain, wallPicture } from "./wall";

const ROW = 18;

/** A design is hung once: "cherry-crew" and "cherry-kids" are the same cherries. */
const designOf = (p: ProductSummary) => p.slug.split("-")[0];

/**
 * The socks for the wall: crew height, in stock, taken in turn from the three shelves so it shows all of the shop, each
 * design once, and no more than a third of them white, grey or black.
 */
export function pickWall(shelves: ProductSummary[][], n: number): ProductSummary[] {
  const queues = shelves.map((s) => s.filter((p) => p.inStock && p.cut?.slug === "crew" && wallPicture(p.image?.url)));
  const seen = new Set<string>(), out: ProductSummary[] = [];
  let plain = 0;
  for (let i = 0; out.length < n && queues.some((q) => i < q.length); i++) {
    for (const q of queues) {
      const p = q[i];
      if (!p || out.length >= n || seen.has(designOf(p)) || (isPlain(p) && plain >= n / 3)) continue;
      if (isPlain(p)) plain++;
      seen.add(designOf(p));
      out.push(p);
    }
  }
  return out;
}

/**
 * The stall's wall: the shop's own socks hanging in two rows, sorted by colour the way the family hangs them. Every sock
 * is a link to its product, from the live catalogue. The line below says which sock you are looking at. On a phone the
 * wall slides sideways under the finger.
 */
export function SockWall() {
  const { t } = useT();
  const { money } = useMoney();
  const shelves = useAsync((signal) => Promise.all((["WOMEN", "MEN", "KIDS"] as const).map((category) => listProducts({ category, pageSize: 48 }, signal).then((r) => r.items))), []);
  const rows = useMemo(() => {
    if (!shelves.data) return [];
    const socks = pickWall(shelves.data, ROW * 2);
    // Every other sock goes to the second row, so both rows run through all the colours.
    return [0, 1].map((r) => hangByColour(socks.filter((_, i) => i % 2 === r)));
  }, [shelves.data]);
  const [look, setLook] = useState<ProductSummary | null>(null);
  const wall = useRef<HTMLDivElement>(null);
  // Start in the middle, where the colours are: the pale socks hang at one end and the dark ones at the other.
  useEffect(() => { const w = wall.current; if (w && rows.length) w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2; }, [rows]);
  if (shelves.error || (shelves.data && rows[0].length < 6)) return null;

  return (
    <div className="av-wall">
      <div className="av-wall__scroll" ref={wall} role="group" aria-label={t("wall.label")} tabIndex={0}>
        {rows.map((row, r) => (
          <ul key={r} className="av-wall__row" onMouseLeave={() => setLook(null)}>
            {row.map((p, i) => {
              const { src, w, h } = wallPicture(p.image?.url)!;
              return (
                <li key={p.slug} style={{ "--i": i } as React.CSSProperties}>
                  <Link className="av-wall__sock" to={`/products/${p.slug}`} aria-label={`${p.name}, ${money(p.minPrice ?? 0)}`} onMouseEnter={() => setLook(p)} onFocus={() => setLook(p)}>
                    <img src={src} alt="" width={w} height={h} decoding="async" fetchPriority={r === 0 ? "high" : undefined} draggable={false} />
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
      <p className="av-wall__look" aria-hidden="true">
        {look ? <><strong>{look.name}</strong> {money(look.minPrice ?? 0)}</> : t("wall.hint")}
      </p>
    </div>
  );
}
