import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { loadDeckFromMarkdown } from "../../lib/markdownPublications";
import { SiteChrome } from "../../components/SiteChrome";
import { StrategyLandscapeClient } from "../../components/StrategyLandscapeClient";

export default function StrategyPage() {
  const manifest = loadCourseManifest();
  const strategyDeck = loadDeckFromMarkdown("docs/slides/CONTROL-OS-MARKET-SOTA-INVESTOR-DECK.md");
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="atlas" searchItems={searchItems}>
      <StrategyLandscapeClient strategyDeck={strategyDeck} />
    </SiteChrome>
  );
}
