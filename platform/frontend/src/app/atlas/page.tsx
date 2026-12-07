import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { LimitAtlasClient } from "../../components/LimitAtlasClient";

export default function AtlasPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="atlas" searchItems={searchItems}>
      <LimitAtlasClient units={manifest.units} limits={manifest.limits} />
    </SiteChrome>
  );
}
