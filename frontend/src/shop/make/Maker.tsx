import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { listProducts } from "../../api/endpoints";
import type { ProductSummary } from "../../api/types";
import { SockArt } from "../../brand/SockArt";
import { sockCloth, sockOutline, sockTop } from "../../brand/sockDrawing";
import { Button } from "../../components/Button";
import { useAsync } from "../../hooks/useAsync";
import { useT } from "../../i18n/I18n";
import type { MessageKey } from "../../i18n/en";
import { loadSockSpecs, pictureIn } from "../fitting/specs";
import { useMoney } from "../useMoney";
import { closest, CUTS, hexOf, PATTERNS, specOf, surprise, toQuery, YARNS, type Design, type MakePattern, type Yarn } from "./design";
import { KNIT_H, KNIT_W, knitter, type Knitter } from "./knit";

const CUT_NAME = { "no-show": "fd.noShow", ankle: "fd.ankle", crew: "fd.crew", "mid-long": "fd.mid", "knee-high": "fd.knee" } as const satisfies Record<string, MessageKey>;

/** Every sock in stock, fetched once per visit: the shelf the design is compared with. */
let stock: Promise<ProductSummary[]> | null = null;
function wholeShelf(): Promise<ProductSummary[]> {
  stock ??= (async () => {
    const page = (n: number) => listProducts({ inStock: true, pageSize: 48, page: n });
    const first = await page(0);
    const rest = await Promise.all(Array.from({ length: first.totalPages - 1 }, (_, i) => page(i + 1)));
    return [first, ...rest].flatMap((r) => r.items);
  })().catch((e) => { stock = null; throw e; });
  return stock;
}

/** The sock itself: knitted on the graphics card, or drawn where that is not possible. */
function Sock({ design, label }: { design: Design; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const knit = useRef<Knitter | null>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const c = canvas.current!;
    const k = knitter(c);
    if (!k) { setDrawn(true); return; }
    knit.current = k;
    const lost = () => setDrawn(true);
    c.addEventListener("webglcontextlost", lost);
    return () => { k.stop(); knit.current = null; c.removeEventListener("webglcontextlost", lost); };
  }, []);
  useEffect(() => {
    knit.current?.show(specOf(design), !window.matchMedia("(prefers-reduced-motion: reduce)").matches).catch(() => setDrawn(true));
  }, [design]);
  return drawn
    ? <SockArt {...specOf(design)} className="av-make__drawn" />
    : <canvas ref={canvas} className="av-make__canvas" width={KNIT_W} height={KNIT_H} role="img" aria-label={label} />;
}

/** A piece of the pattern in the chosen yarns, cut from the same cloth as the sock. */
const swatch = (d: Design, pattern: MakePattern) =>
  `url("data:image/svg+xml,${encodeURIComponent(sockCloth({ ...specOf(d), cut: "crew", pattern }, "s").replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, 'viewBox="4 74 92 92" width="92" height="92"'))}")`;

function Yarns({ value, onPick, legend }: { value: Yarn; onPick: (y: Yarn) => void; legend: string }) {
  const { t } = useT();
  return (
    <fieldset className="av-make__set">
      <legend>{legend}: <strong>{t(`yarn.${value}` as MessageKey)}</strong></legend>
      <div className="av-make__yarns">
        {YARNS.map((y) => <button key={y} type="button" aria-pressed={y === value} aria-label={t(`yarn.${y}` as MessageKey)} style={{ background: hexOf(y) }} onClick={() => onPick(y)} />)}
      </div>
    </fieldset>
  );
}

/**
 * Make up a sock, and the shop finds the closest one it has. The visitor picks a pattern, two yarns and a height; the
 * sock is knitted again in front of them, row by row, and the shelf below answers with real socks in stock. It is a
 * search you do by hand, not an order form: the shop does not knit to order, and the text says so.
 */
export function Maker({ design, onChange, heading: H = "h2" }: { design: Design; onChange: (d: Design) => void; heading?: "h1" | "h2" }) {
  const { t } = useT();
  const { money } = useMoney();
  const shelf = useAsync(() => Promise.all([wholeShelf(), loadSockSpecs()]), []);
  const found = useMemo(() => (shelf.data ? closest(design, ...shelf.data) : []), [design, shelf.data]);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [design]);
  const set = (part: Partial<Design>) => onChange({ ...design, ...part });
  const pattern = t(`knit.${design.pattern}` as MessageKey);
  const label = `${pattern}, ${t(CUT_NAME[design.cut])}, ${t(`yarn.${design.main}` as MessageKey)}, ${t(`yarn.${design.accent}` as MessageKey)}`;
  const share = async () => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/make?${toQuery(design)}`); setCopied(true); } catch { /* the address bar on /make has the same link */ }
  };

  return (
    <section className="av-make" style={{ "--yarn": hexOf(design.main) } as CSSProperties} aria-labelledby="make-title">
      <div className="av-container">
        <header className="av-make__head">
          <H id="make-title">{t("make.title")}</H>
          <p>{t("make.lead")}</p>
        </header>
        <div className="av-make__bench">
          <fieldset className="av-make__set av-make__patterns">
            <legend>{t("make.pattern")}: <strong>{pattern}</strong></legend>
            <div>
              {PATTERNS.map((p) => (
                <button key={p} type="button" aria-pressed={p === design.pattern} aria-label={t(`knit.${p}` as MessageKey)} title={t(`knit.${p}` as MessageKey)} style={{ backgroundImage: swatch(design, p) }} onClick={() => set({ pattern: p })} />
              ))}
            </div>
          </fieldset>
          <div className="av-make__stage"><Sock design={design} label={label} /></div>
          <div className="av-make__side">
            <Yarns legend={t("make.main")} value={design.main} onPick={(main) => set({ main })} />
            <Yarns legend={t("make.accent")} value={design.accent} onPick={(accent) => set({ accent })} />
            <fieldset className="av-make__set">
              <legend>{t("make.height")}: <strong>{t(CUT_NAME[design.cut])}</strong></legend>
              <div className="av-make__cuts">
                {CUTS.map((c) => (
                  <button key={c} type="button" aria-pressed={c === design.cut} aria-label={t(CUT_NAME[c])} onClick={() => set({ cut: c })}>
                    <svg viewBox="-10 -136 246 446" aria-hidden="true"><path d={sockOutline(c)} data-top={sockTop(c)} /></svg>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="av-make__acts">
              <Button variant="secondary" onClick={() => onChange(surprise(design))}>{t("make.surprise")}</Button>
              <button type="button" className="av-linkbtn" onClick={share}>{t(copied ? "make.copied" : "make.share")}</button>
            </div>
          </div>
        </div>

        {found.length > 0 && (
          <div className="av-make__found">
            <h3>{t("make.found")}</h3>
            <ul>
              {found.map(({ product: p, hex }) => (
                <li key={p.slug}>
                  <Link className="av-make__match" to={`/products/${p.slug}?colour=${hex.slice(1)}`}>
                    <img src={pictureIn(shelf.data![1], p.slug, p.image?.url, hex) ?? p.image?.url} alt="" width={640} height={800} loading="lazy" decoding="async" />
                    <span><strong>{p.name}</strong>{t(`nav.${p.category.toLowerCase()}` as MessageKey)} · {money(p.minPrice ?? 0)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
