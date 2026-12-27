import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FIRST } from "../make/design";

const Maker = lazy(() => import("../make/Maker").then((m) => ({ default: m.Maker })));

/** The sock maker on the home page. Its code and pictures are fetched when the visitor is about to reach it. */
export function MakeSection() {
  const [near, setNear] = useState(false);
  const [design, setDesign] = useState(FIRST);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="av-makebox">
      {near && <Suspense fallback={null}><Maker design={design} onChange={setDesign} /></Suspense>}
    </div>
  );
}
