import { SiteChrome } from "../../components/SiteChrome";
import { AssessmentClient } from "../../components/AssessmentClient";
import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";

export default function AssessmentPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="assessment" searchItems={searchItems}>
      <AssessmentClient units={manifest.units} />
    </SiteChrome>
  );
}
