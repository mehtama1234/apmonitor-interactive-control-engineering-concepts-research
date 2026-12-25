import { SiteChrome } from "../../components/SiteChrome";
import { WhitepaperClient } from "../../components/WhitepaperClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { loadWhitepaperFromMarkdown } from "../../lib/markdownPublications";

export default function WhitepaperPage() {
  const manifest = loadCourseManifest();
  const whitepaper = loadWhitepaperFromMarkdown();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="whitepaper" searchItems={searchItems}>
      <WhitepaperClient units={manifest.units} whitepaper={whitepaper} />
    </SiteChrome>
  );
}
