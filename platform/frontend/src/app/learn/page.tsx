import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { CurriculumIndexClient } from "../../components/CurriculumIndexClient";

export default function LearnIndexPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="learn" searchItems={searchItems}>
      <CurriculumIndexClient
        units={manifest.units}
        limits={manifest.limits}
        labCount={manifest.labCount}
      />
    </SiteChrome>
  );
}
