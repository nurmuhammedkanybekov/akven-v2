import { Bestsellers } from "../shop/home/Bestsellers";
import { FamiliesSay } from "../shop/home/FamiliesSay";
import { Family } from "../shop/home/Family";
import { ForBusiness } from "../shop/home/ForBusiness";
import { ForYou } from "../shop/home/ForYou";
import { Hero } from "../shop/home/Hero";
import { LadderStrip } from "../shop/home/LadderStrip";
import { Shelves } from "../shop/home/Shelves";

/**
 * The home page in the order people shop: the socks, the shelves, what sells, the price for more pairs, what others
 * say, then the family with its stall, and wholesale last. Pictures and prices do the talking; the longer stories have
 * pages of their own (/story, /visit, /gifts, /fitting, /family).
 */
export function HomePage() {
  return (
    <div className="av-home">
      <Hero />
      <Shelves />
      <Bestsellers />
      <LadderStrip />
      <ForYou />
      <FamiliesSay />
      <Family />
      <ForBusiness />
    </div>
  );
}
