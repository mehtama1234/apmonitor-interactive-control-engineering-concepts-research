import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { PlatformExplorerClient } from "../../components/PlatformExplorerClient";

export default function PlatformPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="platform" searchItems={searchItems}>
      <PlatformExplorerClient />
    </SiteChrome>
  );
}
