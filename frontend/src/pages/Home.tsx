import { Bestsellers } from "../shop/home/Bestsellers";
import { FamiliesSay } from "../shop/home/FamiliesSay";
import { Family } from "../shop/home/Family";
import { ForYou } from "../shop/home/ForYou";
import { Hero } from "../shop/home/Hero";
import { Notes } from "../shop/home/Notes";
import { Shelves } from "../shop/home/Shelves";

/**
 * The home page, one idea per screen: a pair, the four shelves, what sells, the family, a customer's words, and three
 * notes. It is kept short and quiet on purpose; the longer stories and the tools have pages of their own (/story,
 * /visit, /gifts, /fitting, /family, /make).
 */
export function HomePage() {
  return (
    <div className="av-home">
      <Hero />
      <Shelves />
      <Bestsellers />
      <ForYou />
      <Family />
      <FamiliesSay />
      <Notes />
    </div>
  );
}
