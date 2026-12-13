import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { ProjectsShowcaseClient } from "../../components/ProjectsShowcaseClient";

export default function ProjectsPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="projects" searchItems={searchItems}>
      <ProjectsShowcaseClient
        units={manifest.units}
        limits={manifest.limits}
        generatedAt={manifest.generatedAt}
      />
    </SiteChrome>
  );
}
