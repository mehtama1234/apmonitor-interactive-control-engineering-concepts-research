import { buildSearchIndex, loadCourseManifest } from "../../lib/courseManifest";
import { SiteChrome } from "../../components/SiteChrome";
import { WorkspacesDirectoryClient } from "../../components/WorkspacesDirectoryClient";

export default function WorkspacesPage() {
  const manifest = loadCourseManifest();
  const searchItems = buildSearchIndex(manifest);
  return (
    <SiteChrome active="workspaces" searchItems={searchItems}>
      <WorkspacesDirectoryClient />
    </SiteChrome>
  );
}
