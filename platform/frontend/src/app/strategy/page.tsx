import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { StrategyLandscapeClient } from "../../components/StrategyLandscapeClient";

export default function StrategyPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="atlas" searchItems={searchItems}>
      <StrategyLandscapeClient />
    </SiteChrome>
  );
}
