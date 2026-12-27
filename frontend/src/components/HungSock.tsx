import { wallSize } from "../shop/home/wall";

/** One sock hanging by its cuff, as on the stall's wall: a picture of a design the shop sells. Decorative. */
export function HungSock({ name, className }: { name: string; className?: string }) {
  const [w, h] = wallSize(name) ?? [364, 660];
  return <img src={`/media/wall/${name}.webp`} alt="" width={w} height={h} loading="lazy" decoding="async" className={`av-hung${className ? ` ${className}` : ""}`} />;
}
