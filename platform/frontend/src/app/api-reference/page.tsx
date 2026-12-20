import { SiteChrome } from "../../components/SiteChrome";
import { ApiReferenceClient } from "../../components/ApiReferenceClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";

export default function ApiReferencePage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="platform" searchItems={searchItems}>
      <ApiReferenceClient />
    </SiteChrome>
  );
}
