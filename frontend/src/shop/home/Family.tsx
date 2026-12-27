import { Link } from "react-router-dom";
import { sockCloth, type SockSpec } from "../../brand/sockDrawing";
import { Button } from "../../components/Button";
import { OpenNow } from "../../components/OpenNow";
import { useT } from "../../i18n/I18n";
import { useShopInfo } from "../useShopInfo";

/** The container's number, knitted: shyrdak horns, the oimo chain and a winter jacquard, each band repeated down the sign. */
const NUMBER: Array<{ sign: string; wide: number; spec: Pick<SockSpec, "pattern" | "main" | "accent" | "second"> }> = [
  { sign: "7", wide: 46, spec: { pattern: "shyrdak", main: "#b8323a", accent: "#b8323a", second: "#e9dfc8" } },
  { sign: "0", wide: 52, spec: { pattern: "oimo", main: "#1f2a44", accent: "#1f2a44", second: "#d9a531" } },
  { sign: "-", wide: 52, spec: { pattern: "oimo", main: "#d9a531", accent: "#d9a531", second: "#6e2232" } },
  { sign: "E", wide: 40, spec: { pattern: "fairisle", main: "#2f5a46", accent: "#2f5a46", second: "#efece4" } },
];
const KNITTED = NUMBER.map(({ sign, wide, spec }, i) => {
  const svg = sockCloth({ cut: "crew", heel: false, ...spec }, `n${i}`);
  const [, top, tall] = /<rect x="-10" y="([\d.-]+)" width="250" height="([\d.]+)"/.exec(svg)!;      // the band alone
  const tile = svg.replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 ${top} ${wide} ${tall}" width="${wide}" height="${tall}"`);
  return { sign, style: { backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(tile)}")`, backgroundSize: `${wide / 200}em auto` } };
});

/** Who is behind the shop and where to find them: the stall's number as large as it deserves, then the family and the hours. */
export function Family() {
  const { t } = useT();
  const stall = useShopInfo()?.pickupPoints[0];
  return (
    <section className="av-fam" aria-labelledby="names-title">
      <div className="av-container">
        <p className="av-fam__number" aria-hidden="true">{KNITTED.map((k) => <span key={k.sign} style={k.style}>{k.sign}</span>)}</p>
        <div className="av-fam__grid">
          <div className="av-fam__stall">
            <h2>{t("dordoi.title")}</h2>
            {stall && <OpenNow point={stall} />}
            <p>{t("dordoi.lead")}</p>
            <Button to="/visit">{t("dordoi.visit")}</Button>
          </div>
          <div className="av-fam__copy">
            <h2 id="names-title">{t("names.title")}</h2>
            <p>{t("story.lead")}</p>
            <Link to="/story" className="av-fam__more">{t("names.cta")}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
