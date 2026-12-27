import { Bestsellers } from "../shop/home/Bestsellers";
import { FamiliesSay } from "../shop/home/FamiliesSay";
import { Family } from "../shop/home/Family";
import { ForBusiness } from "../shop/home/ForBusiness";
import { ForYou } from "../shop/home/ForYou";
import { Hero } from "../shop/home/Hero";
import { MakeSection } from "../shop/home/MakeSection";
import { PairRail } from "../shop/home/PairRail";
import { Shelves } from "../shop/home/Shelves";

/**
 * The home page is the stall: the wall of socks to look through, a sock to make up yourself, the shelves, what sells, a
 * rail that shows the price falling as it fills, what others say, then the container with its family, and wholesale
 * last. The longer stories have pages of their own (/story, /visit, /gifts, /fitting, /family).
 */
export function HomePage() {
  return (
    <div className="av-home">
      <Hero />
      <MakeSection />
      <Shelves />
      <Bestsellers />
      <PairRail />
      <ForYou />
      <FamiliesSay />
      <Family />
      <ForBusiness />
    </div>
  );
}
