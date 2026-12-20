import { SiteChrome } from "../../components/SiteChrome";
import { WhitepaperClient } from "../../components/WhitepaperClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";

export default function WhitepaperPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="whitepaper" searchItems={searchItems}>
      <WhitepaperClient units={manifest.units} />
    </SiteChrome>
  );
}
