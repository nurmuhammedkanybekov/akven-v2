import { HungSock } from "../components/HungSock";
import { Button } from "../components/Button";
import { usePageTitle } from "../hooks/usePageTitle";
import { useT } from "../i18n/I18n";
import { DordoiStory } from "../shop/home/DordoiStory";
import { TwoNames } from "../shop/home/TwoNames";
import { UpClose } from "../shop/home/UpClose";
import { StoryJourney } from "../shop/story/StoryJourney";
import { DayAtStall, StoryLetter } from "../shop/story/StoryLetter";
import { TwoCrafts } from "../shop/home/TwoCrafts";

/** A family's worth of socks, one for each of them. */
const FAMILY = ["navy-gold-argyle-men", "little-heart-crew", "oimo-crew", "daisy-crew", "dino-home-grip"];

/**
 * Our story: the two names, a letter from the family, the family's years, a day at the stall and the journey of a pair, the stall at Dordoi as the scene that plays on scroll, and the plain facts (since when,
 * where the socks are made, where they are sold, who runs it), with the way to the stall.
 */
export function StoryPage() {
  const { t } = useT();
  usePageTitle(t("nav.story"));
  return (
    <>
      <TwoNames page />
      <StoryLetter />
      <StoryJourney />
      <TwoCrafts story />
      <DayAtStall />
      <DordoiStory />
      <UpClose />
      <section className="av-block" aria-labelledby="facts-title">
        <div className="av-container av-story2">
          <div className="av-stack">
            <h2 id="facts-title">{t("story.title")}</h2>
            <p className="av-lead">{t("storyp.more")}</p>
            <div className="av-row"><Button to="/visit">{t("story.cta")}</Button><Button to="/shop" variant="secondary">{t("hero6.shop")}</Button></div>
          </div>
          <div className="av-story2__side">
            <div className="av-story2__socks" aria-hidden="true">
              {FAMILY.map((name) => <HungSock key={name} name={name} />)}
            </div>
            <dl className="av-story2__facts">
              <div><dt>{t("story.started")}</dt><dd>{t("story.startedV")}</dd></div>
              <div><dt>{t("story.made")}</dt><dd>{t("story.madeV")}</dd></div>
              <div><dt>{t("story.sold")}</dt><dd>{t("story.soldV")}</dd></div>
              <div><dt>{t("story.run")}</dt><dd>{t("story.runV")}</dd></div>
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
