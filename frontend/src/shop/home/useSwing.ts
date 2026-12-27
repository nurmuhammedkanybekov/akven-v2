import { useEffect, type RefObject } from "react";

/**
 * Lets the hanging socks swing. Each one is a small pendulum: the pointer pushes the socks it passes, dragging the wall
 * on a phone sets all of them going, and they settle by themselves. Nothing runs while the wall is still, and nothing
 * moves for visitors who ask for less motion.
 */
export function useSwing(wall: RefObject<HTMLElement>, hung: unknown) {
  useEffect(() => {
    const box = wall.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const socks = [...box.querySelectorAll<HTMLElement>(".av-wall__sock")].map((el) => ({ el, angle: 0, speed: 0, x: 0, top: 0, bottom: 0 }));
    let frame = 0, before = 0, px = 0, seen = 0, left = box.scrollLeft;
    const measure = () => { for (const s of socks) { const r = s.el.parentElement!.getBoundingClientRect(); s.x = r.left + s.el.offsetWidth * 0.36; s.top = r.top; s.bottom = r.top + s.el.offsetHeight; } };
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - before) / 1000 || 0.016);
      before = now;
      let alive = false;
      for (const s of socks) {
        if (!s.angle && !s.speed) continue;
        s.speed += (-46 * s.angle - 2.6 * s.speed) * dt;
        s.angle = Math.max(-16, Math.min(16, s.angle + s.speed * dt));
        if (Math.abs(s.angle) < 0.04 && Math.abs(s.speed) < 0.3) { s.angle = s.speed = 0; s.el.style.transform = ""; }
        else { alive = true; s.el.style.transform = `rotate(${s.angle.toFixed(2)}deg)`; }
      }
      frame = alive ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (e.timeStamp - seen > 250) { measure(); px = e.clientX; }      // the page may have scrolled since
      seen = e.timeStamp;
      const push = Math.max(-40, Math.min(40, e.clientX - px));
      px = e.clientX;
      if (!push) return;
      for (const s of socks) {
        const near = 1 - Math.abs(s.x - e.clientX) / (s.el.offsetWidth * 0.55);
        if (near > 0 && e.clientY > s.top && e.clientY < s.bottom) s.speed = Math.max(-70, Math.min(70, s.speed - push * near * 1.5));
      }
      wake();
    };
    const drag = () => {
      const by = Math.max(-30, Math.min(30, box.scrollLeft - left));
      left = box.scrollLeft;
      for (const s of socks) s.speed = Math.max(-45, Math.min(45, s.speed + by * 0.9));
      wake();
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("scroll", drag, { passive: true });
    // Just hung up: a last small sway, each its own.
    socks.forEach((s, i) => { s.speed = (i % 2 ? 1 : -1) * (14 + ((i * 7) % 12)); });
    if (socks.length) wake();
    return () => { cancelAnimationFrame(frame); box.removeEventListener("pointermove", move); box.removeEventListener("scroll", drag); for (const s of socks) s.el.style.transform = ""; };
  }, [wall, hung]);
}
