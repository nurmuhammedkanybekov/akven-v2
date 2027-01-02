import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { DemoNote, useDemoMode } from "./DemoRibbon";
import { Logo } from "../brand/Logo";
import { LanguageSwitch, useT } from "../i18n/I18n";
import type { MessageKey } from "../i18n/en";
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";
import { CurrencySwitch } from "../shop/useMoney";
import { Preferences } from "./Preferences";
import { SearchOverlay } from "./SearchOverlay";

const NAV: Array<{ to: string; key: MessageKey }> = [
  { to: "/shop", key: "nav.shop" },
  { to: "/men", key: "nav.men" },
  { to: "/women", key: "nav.women" },
  { to: "/kids", key: "nav.kids" },
  { to: "/gifts", key: "nav.gifts" },
  { to: "/story", key: "nav.story" },
];

/** What the phone menu lists under the shelves, smaller: on a computer these stand in the top bar and the footer. */
const MORE: Array<{ to: string; key: MessageKey }> = [
  { to: "/sizes", key: "nav.findSize" },
  { to: "/family", key: "nav.family" },
  { to: "/wholesale", key: "nav.wholesale" },
  { to: "/visit", key: "nav.visit" },
  { to: "/saved", key: "nav.savedTitle" },
  { to: "/orders/find", key: "find.title" },
];

const MESSAGES: MessageKey[] = ["ann.1", "ann.2", "ann.3"];

interface HeaderProps {
  cartCount?: number;
  savedCount?: number;
  /** Where the person icon leads: the login page for visitors, the admin for staff. */
  accountTo?: string;
  accountLabel?: string;
  extra?: ReactNode;
}

/** One short message at a time in the top bar, changing every few seconds (held still for reduced motion). */
function useRotation(count: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % count), ms);
    return () => window.clearInterval(id);
  }, [count, ms]);
  return i;
}

/**
 * The top bar's message. On a narrow screen a long Russian or Kyrgyz message wraps onto a second line inside a bar
 * of fixed height, instead of gliding sideways and being cut off: it is read at once, and nothing below it moves.
 */
function AnnText({ text }: { text: string }) {
  return <p className="av-ann__text"><span className="av-ann__run">{text}</span></p>;
}

export function Header({ cartCount = 0, savedCount = 0, accountTo = "/login", accountLabel, extra }: HeaderProps) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t, lang } = useT();
  const { pathname } = useLocation();
  const msg = useRotation(MESSAGES.length, 5000);
  const demo = useDemoMode();
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  // The heart in the logo beats when a sock goes into the bag or onto the saved list.
  const had = useRef({ cartCount, savedCount });
  useEffect(() => {
    const more = cartCount > had.current.cartCount || savedCount > had.current.savedCount;
    had.current = { cartCount, savedCount };
    const logo = logoRef.current;
    if (!more || !logo) return;
    logo.classList.remove("is-beat");
    void logo.offsetWidth;
    logo.classList.add("is-beat");
  }, [cartCount, savedCount]);
  const actionsRef = useRef<HTMLDivElement>(null);
  // The menu links must never be cut off: when they do not fit beside the logo (a long language, a narrow window),
  // the header switches to the menu button instead.
  // 0: the links as designed, 1: a little tighter, 2: the menu button.
  const [fit, setFit] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    const nav = navRef.current, bar = nav?.parentElement, logo = logoRef.current;
    if (!nav || !bar || !logo || typeof ResizeObserver === "undefined") return;
    let lastWidth = -1;
    const check = (force = false) => {
      if (getComputedStyle(nav).display === "none") { setFit(0); return; }
      // Only a change of width matters: the header's height changes with the menu's own size, and reacting to that
      // made the menu flip between two sizes on every frame.
      if (!force && bar.clientWidth === lastWidth) return;
      lastWidth = bar.clientWidth;
      // Measure the links at their designed size, whatever size they are shown at now: take the tighter and compact
      // styles off for the measurement and put them back before the browser paints.
      const tight = nav.classList.contains("is-tight"), compact = bar.classList.contains("is-compact");
      nav.classList.remove("is-tight"); bar.classList.remove("is-compact");
      const gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
      const links = Array.from(nav.children) as HTMLElement[];
      const full = links.reduce((w, a) => w + a.scrollWidth, 0) + gap * Math.max(0, links.length - 1);
      nav.classList.add("is-tight");
      const tgap = parseFloat(getComputedStyle(nav).columnGap) || 0;
      const tightW = links.reduce((w, a) => w + a.scrollWidth, 0) + tgap * Math.max(0, links.length - 1);
      if (!tight) nav.classList.remove("is-tight");
      if (compact) bar.classList.add("is-compact");
      const room = bar.clientWidth - logo.offsetWidth - (actionsRef.current?.offsetWidth ?? 0) - 2 * (parseFloat(getComputedStyle(bar).columnGap) || 0);
      setFit(full <= room - 2 ? 0 : tightW <= room - 2 ? 1 : 2);
    };
    const ro = new ResizeObserver(() => check());
    ro.observe(bar);
    check(true);
    document.fonts?.ready.then(() => check(true)).catch(() => undefined);
    return () => ro.disconnect();
  }, [lang]);
  const [drawerTop, setDrawerTop] = useState(108);
  const [searching, setSearching] = useState(false);
  // "/" opens the search from anywhere, unless the visitor is typing in a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (open && headerRef.current) setDrawerTop(Math.max(0, headerRef.current.getBoundingClientRect().bottom));
    document.body.classList.toggle("av-locked", open);
    return () => document.body.classList.remove("av-locked");
  }, [open]);

  return (
    <>
      <div className="av-ann" role="region" aria-label={t("ann.label")}>
        <div className="av-container av-ann__bar">
          {demo ? <DemoNote /> : <AnnText key={msg} text={t(MESSAGES[msg])} />}
          <div className="av-ann__side">
            <NavLink to="/wholesale">{t("nav.wholesale")}</NavLink>
            <NavLink to="/visit">{t("nav.visit")}</NavLink>
            <Preferences extra={extra} />
          </div>
        </div>
      </div>
      <header ref={headerRef} className={`av-header${scrolled ? " is-scrolled" : ""}`}>
        <div className="av-container">
          <div className={`av-header__bar${fit === 2 ? " is-compact" : ""}`}>
            <button type="button" className="av-icon-btn av-menu-btn" aria-expanded={open} aria-controls="mobile-nav"
                    aria-label={open ? t("nav.close") : t("nav.open")} onClick={() => setOpen(!open)}>
              {open ? <CloseIcon /> : <MenuIcon />}
            </button>
            <Link ref={logoRef} to="/" className="av-header__logo" aria-label={t("nav.home")}><Logo height={32} write /></Link>
            <nav ref={navRef} className={`av-nav${fit === 1 ? " is-tight" : ""}`} aria-label={t("nav.main")}>
              {NAV.map((n) => <NavLink key={n.to} to={n.to}>{t(n.key)}</NavLink>)}
            </nav>
            <div ref={actionsRef} className="av-header__actions">
              <button type="button" className="av-icon-btn" aria-label={t("nav.search")} aria-keyshortcuts="/" onClick={() => setSearching(true)}><SearchIcon /></button>
              <Link className="av-icon-btn av-hide-md" to="/saved" aria-label={t("nav.saved", { n: savedCount })}>
                <HeartIcon />
                {savedCount > 0 && <span key={savedCount} className="av-icon-btn__count" aria-hidden="true">{savedCount}</span>}
              </Link>
              <Link className="av-icon-btn" to={accountTo} aria-label={accountLabel ?? t("nav.signin")}><UserIcon /></Link>
              <Link className="av-icon-btn" to="/cart" aria-label={t("nav.bag", { n: cartCount })} data-bag-target=""
                    onAnimationEnd={(e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("is-bump"); }}>
                <BagIcon />
                {cartCount > 0 && <span key={cartCount} className="av-icon-btn__count" aria-hidden="true">{cartCount}</span>}
              </Link>
            </div>
          </div>
        </div>
      </header>
      <SearchOverlay open={searching} onClose={() => setSearching(false)} />
      <nav id="mobile-nav" className={`av-drawer${open ? " is-open" : ""}`} style={{ top: drawerTop }} aria-label={t("nav.main")} aria-hidden={!open} {...({ inert: open ? undefined : "" } as object)}>
        <div className="av-drawer__links">
          {NAV.map((n, i) => (
            <NavLink key={n.to} to={n.to} style={{ "--i": i } as React.CSSProperties}>{t(n.key)}</NavLink>
          ))}
        </div>
        <div className="av-drawer__more">
          {MORE.map((n) => <NavLink key={n.to} to={n.to}>{t(n.key)}</NavLink>)}
        </div>
        <div className="av-mobile-nav__langs">
          <LanguageSwitch />
          <CurrencySwitch />
          {extra}
        </div>
      </nav>
    </>
  );
}
