import { notFound } from "next/navigation";
import { buildSearchIndex, loadCourseManifest } from "../../../lib/courseManifest";
import { SiteChrome } from "../../../components/SiteChrome";
import { UnitReaderClient } from "../../../components/UnitReaderClient";

export function generateStaticParams() {
  const manifest = loadCourseManifest();
  return manifest.units.map((u) => ({ slug: u.slug }));
}

export default async function LearnUnitPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const manifest = loadCourseManifest();
  const idx = manifest.units.findIndex((u) => u.slug === slug);
  if (idx < 0) notFound();
  const unit = manifest.units[idx];
  const prev = idx > 0 ? { slug: manifest.units[idx - 1].slug, title: manifest.units[idx - 1].lab?.topic ?? manifest.units[idx - 1].title } : null;
  const next = idx < manifest.units.length - 1 ? { slug: manifest.units[idx + 1].slug, title: manifest.units[idx + 1].lab?.topic ?? manifest.units[idx + 1].title } : null;
  const searchItems = buildSearchIndex(manifest);

  return (
    <SiteChrome active="learn" searchItems={searchItems}>
      <UnitReaderClient unit={unit} prevUnit={prev} nextUnit={next} />
    </SiteChrome>
  );
}
