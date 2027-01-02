import { useEffect, useState } from "react";
import type { ImageView } from "../api/types";

/**
 * The picture to show while another one is on its way: the one already on the page (or the one clicked on the shelf,
 * before) stays until the next has loaded, so changing a colour never leaves an empty frame in between.
 */
export function useSteadyImage(next: ImageView | undefined, before?: string | null): ImageView | undefined {
  const [now, setNow] = useState<ImageView | undefined>(() => (next && before && before !== next.url ? { ...next, url: before } : next));
  useEffect(() => {
    if (!next) { setNow(undefined); return; }
    let stop = false;
    const show = () => { if (!stop) setNow(next); };
    const img = new Image();
    img.src = next.url;
    if (typeof img.decode === "function") img.decode().then(show, show); else show();
    return () => { stop = true; };
  }, [next]);
  return now;
}
