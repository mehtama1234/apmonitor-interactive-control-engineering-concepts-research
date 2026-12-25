import { SiteChrome } from "../../components/SiteChrome";
import { ConferenceDeckClient } from "../../components/ConferenceDeckClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { loadDeckFromMarkdown } from "../../lib/markdownPublications";

export default function DeckPage() {
  const manifest = loadCourseManifest();
  const deck = loadDeckFromMarkdown("docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md");
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="deck" searchItems={searchItems}>
      <ConferenceDeckClient units={manifest.units} deck={deck} />
    </SiteChrome>
  );
}
