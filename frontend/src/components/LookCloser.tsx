import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useT } from "../i18n/I18n";
import { CloseIcon } from "./icons";
import { stageFor } from "./ProductImage";

/** The shop's own renders are kept twice: 640 px wide for the shelves, and a sharp one for the product page. */
export const sharpOf = (url: string) => (/^\/media\/products\/[a-z0-9-]+\.webp$/.test(url) ? url.replace("/products/", "/products/large/").replace(/\.webp$/, ".avif") : null);

/** The sharp picture over the small one: the small one is there at once, this one comes in when it has loaded. */
export function SharpImage({ url }: { url: string }) {
  const src = sharpOf(url);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  if (!src || missing) return null;
  return <img className="av-pdp__sharp" src={src} alt="" width={1200} height={1500} decoding="async" data-stage={stageFor(url)} data-ready={ready ? "1" : "0"}
    ref={(el) => { if (el?.complete && el.naturalWidth > 0 && !ready) setReady(true); }} onLoad={() => setReady(true)} onError={() => setMissing(true)} />;
}

/**
 * The picture on the whole screen. A click (or Enter) goes close to that spot and back; up close the picture follows the
 * mouse, and a finger or the arrow keys move it. Escape closes it, like every other window in the shop.
 */
export function LookCloser({ url, alt, name, onClose }: { url: string; alt: string; name: string; onClose: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [close, setClose] = useState<{ x: number; y: number } | null>(null);
  const [src, setSrc] = useState(sharpOf(url) ?? url);
  useEffect(() => { const el = ref.current; if (el && !el.open) el.showModal?.(); stage.current?.focus(); }, []);
  const look = (x: number, y: number) => {
    const el = stage.current;
    if (el) el.scrollTo?.({ left: (el.scrollWidth - el.clientWidth) * x, top: (el.scrollHeight - el.clientHeight) * y, behavior: "instant" as ScrollBehavior });
  };
  useEffect(() => { if (close) look(close.x, close.y); }, [close]);
  const at = (e: { clientX: number; clientY: number }) => ({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
  const follow = (e: PointerEvent) => { if (close && e.pointerType === "mouse") { const p = at(e); look(p.x, p.y); } };
  return (
    <dialog ref={ref} className="av-look" aria-label={name} onClose={onClose} onCancel={onClose}>
      <div ref={stage} role="button" tabIndex={0} aria-pressed={!!close} aria-label={t("pdp.zoom")} className={`av-look__stage${close ? " is-close" : ""}`}
        onClick={(e) => setClose(close ? null : at(e))} onPointerMove={follow}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setClose(close ? null : { x: 0.5, y: 0.5 }); } }}>
        <img src={src} alt={alt} width={1200} height={1500} onLoad={() => { if (close) look(close.x, close.y); }} onError={() => setSrc(url)} />
      </div>
      <button type="button" className="av-icon-btn av-look__close" aria-label={t("pdp.zoomClose")} onClick={onClose}><CloseIcon /></button>
      <p className="av-look__name" aria-hidden="true">{name}</p>
    </dialog>
  );
}
