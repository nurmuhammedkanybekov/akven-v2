/** What a shelf already knows about a sock: the product page shows it at once, while the rest is on its way. */
export interface SockPreview { slug: string; name: string; image: string | null }

const NAME = "sock-picture";
type Change = { finished: Promise<void>; ready: Promise<void> };

/** Resolves when the new page's picture is there, or after a moment without it. Timers, because the browser draws no frames meanwhile. */
const arrived = (selector: string) => new Promise<HTMLElement | null>((done) => {
  let tries = 0;
  const look = () => {
    const el = document.querySelector<HTMLElement>(selector);
    if (el || ++tries > 30) done(el); else window.setTimeout(look, 10);
  };
  window.setTimeout(look, 0);
});

/**
 * Opens a page so that the picture that was clicked grows into the page's own picture (into), instead of one page being
 * swapped for another. Browsers without view transitions, and people who ask for less motion, get the plain page change.
 */
export function growInto(picture: HTMLElement | null, into: string, go: () => void) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (run: () => Promise<void>) => Change };
  if (!picture || still || typeof doc.startViewTransition !== "function") { go(); return; }
  let target: HTMLElement | null = null;
  const unname = () => { for (const el of [picture, target]) if (el) el.style.viewTransitionName = ""; };
  picture.style.viewTransitionName = NAME;
  const change = doc.startViewTransition(async () => {
    picture.style.viewTransitionName = "";
    go();
    target = await arrived(into);
    if (target) target.style.viewTransitionName = NAME;
  });
  // A second click or a hidden tab skips the animation: the page has changed all the same.
  change.ready.catch(() => undefined);
  change.finished.catch(() => undefined).finally(unname);
}

/** A plain click on a link: not "open in a new tab", and not already handled. */
export const plainClick = (e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
