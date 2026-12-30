import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { LANGS, LanguageSwitch, useT } from "../i18n/I18n";
import { CurrencySwitch, useMoney } from "../shop/useMoney";

/** Language, currency and light or dark behind one small button that shows what is chosen now. */
export function Preferences({ extra }: { extra?: ReactNode }) {
  const { t, lang } = useT();
  const { currency } = useMoney();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("focusin", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("focusin", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const now = `${LANGS.find((l) => l.code === lang)?.name}, ${currency === "USD" ? "$" : currency === "KGS" ? t("cur.somShort") : "₽"}`;
  return (
    <div className="av-prefs" ref={box}>
      <button type="button" className="av-prefs__btn" aria-expanded={open} aria-label={`${now}. ${t("lang.label")}, ${t("cur.label")}`} onClick={() => setOpen(!open)}>
        {now}<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && (
        <div className="av-prefs__panel">
          <LanguageSwitch />
          <CurrencySwitch />
          {extra}
        </div>
      )}
    </div>
  );
}
