import { SiteChrome } from "../../components/SiteChrome";
import { ConferenceDeckClient } from "../../components/ConferenceDeckClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";

export default function DeckPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="deck" searchItems={searchItems}>
      <ConferenceDeckClient units={manifest.units} />
    </SiteChrome>
  );
}
