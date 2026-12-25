import fs from "node:fs";
import path from "node:path";

export type WhyLadderData = {
  what_changed: string;
  why_it_helps: string;
  why_that_matters: string;
  fundamental_limit: string;
  simple_picture: string;
  disproof_test: string;
};

export type LabVerificationItem = {
  lab_id: string;
  topic: string;
  fundamental_limit: string;
  metrics: Record<string, number | string | boolean>;
  takeaway: string;
};

export type SurveySection = {
  heading: string;
  body: string[];
};

export type ThreeLensData = {
  academia: string;
  industrialLab: string;
  industry: string;
  gapDiagnosis: string;
};

export type CanonicalLessonData = {
  order: number;
  slug: string;
  source_path: string;
  source_sha256: string;
  word_count: number;
  headline: string;
  physical_limit: string;
  real_machine: string;
  lab_proof: string;
  start_from_scratch: string;
  why_chain: Array<{ question: string; answer: string }>;
  measured_proof: string;
  proof_summary: string;
  disproof_test: string;
};

export type CourseUnit = {
  slug: string;
  order: number;
  domainTrack: "core-foundations" | "industrial-frontiers";
  id: string;
  title: string;
  question: string;
  everydayWords: string[];
  layer1PlainAnswer: string;
  whyLadder: WhyLadderData;
  familiarSituation: {
    example: string;
    what_analogy_does_not_preserve: string;
  };
  concepts: Array<{ word: string; meaning: string }>;
  relationships: string[];
  mechanism: string[];
  boundary: string;
  preciseTerms: Array<{ term: string; plain_anchor: string }>;
  subtopics: string[];
  threeLens: ThreeLensData;
  evidence: {
    source: string;
    inspection_scope: string;
    what_proof_does_not_establish: string;
    source_sha256: string;
  };
  challenge: string;
  transfer: {
    scenario: string;
    question: string;
  };
  rubric: {
    strong: string;
    partial: string;
    misconception: string;
  };
  reviewStatus: string;
  claimsAllowed: boolean;
  lab: LabVerificationItem | null;
  studioWorkspace: string;
  surveySections: SurveySection[];
  canonicalLesson: CanonicalLessonData | null;
};

export type CourseManifest = {
  domainId: string;
  sourceType: string;
  generatedAt: string;
  unitCount: number;
  labCount: number;
  limits: string[];
  units: CourseUnit[];
};

export type SearchItem = {
  id: string;
  kind: "unit" | "lab" | "term" | "workspace";
  title: string;
  subtitle: string;
  href: string;
  tags: string[];
};

function findRepoRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), "../.."),
    path.resolve(process.cwd(), ".."),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "signal-desk.json")) && fs.existsSync(path.join(dir, "mml"))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), "../..");
}

function workspaceForLimit(limit: string, slug: string): string {
  if (slug.includes("override") || slug.includes("safety") || slug.includes("runaway") || slug.includes("fusion") || slug.includes("biological")) {
    return "safety";
  }
  if (slug.includes("economic") || slug.includes("grid") || slug.includes("mpc")) {
    return "economics";
  }
  if (slug.includes("drift") || slug.includes("nonlinear") || slug.includes("semiconductor") || slug.includes("mining")) {
    return "drift";
  }
  if (slug.includes("pid") || slug.includes("feedforward") || slug.includes("multivariable") || slug.includes("dead-time") || slug.includes("process-dynamics")) {
    return "loop-doctor";
  }
  if (limit === "boundary_constraint") return "safety";
  if (limit === "incentive_or_proxy_gap") return "economics";
  return "research";
}

function parseSurveyMarkdown(markdown: string): SurveySection[] {
  const sections: SurveySection[] = [];
  const lines = markdown.split(/\r?\n/);
  let currentHeading = "Overview";
  let currentLines: string[] = [];

  const flush = () => {
    const paragraphs = currentLines
      .join("\n")
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length > 0 && !p.startsWith("---") && !p.startsWith("```"));
    if (paragraphs.length > 0) {
      sections.push({ heading: currentHeading, body: paragraphs.slice(0, 8) });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const h = line.match(/^#{1,3}\s+(.+)/);
    if (h) {
      flush();
      currentHeading = h[1].trim();
    } else {
      currentLines.push(line);
    }
  }
  flush();
  return sections.slice(0, 10);
}

let cachedManifest: CourseManifest | null = null;

export function loadCourseManifest(): CourseManifest {
  if (cachedManifest) return cachedManifest;

  const root = findRepoRoot();
  const mmlDir = path.join(root, "mml");
  if (!fs.existsSync(mmlDir)) {
    const snapshotPath = path.join(process.cwd(), "src/data/course-manifest.json");
    if (fs.existsSync(snapshotPath)) {
      cachedManifest = JSON.parse(fs.readFileSync(snapshotPath, "utf-8")) as CourseManifest;
      return cachedManifest;
    }
  }

  const sdPath = path.join(root, "signal-desk.json");
  const sd = fs.existsSync(sdPath)
    ? (JSON.parse(fs.readFileSync(sdPath, "utf-8")) as { domain_id?: string; source_type?: string })
    : {};

  const labPath = path.join(root, "data/exports/lab-verification-results.json");
  const labData = fs.existsSync(labPath)
    ? (JSON.parse(fs.readFileSync(labPath, "utf-8")) as {
        generated_at?: string;
        labs?: LabVerificationItem[];
      })
    : { labs: [] };

  const labs = labData.labs ?? [];
  const labBySlug = new Map<string, { item: LabVerificationItem; order: number }>();
  labs.forEach((item, idx) => {
    const slug = item.lab_id.replace(/^lab\d+_/, "").replaceAll("_", "-");
    labBySlug.set(slug, { item, order: idx + 1 });
  });

  const lessonsPath = path.join(root, "data/exports/plain-language-lessons.json");
  const lessonsData = fs.existsSync(lessonsPath)
    ? (JSON.parse(fs.readFileSync(lessonsPath, "utf-8")) as {
        lessons?: CanonicalLessonData[];
      })
    : { lessons: [] };
  const lessonByOrder = new Map<number, CanonicalLessonData>();
  for (const lesson of lessonsData.lessons ?? []) {
    lessonByOrder.set(lesson.order, lesson);
  }

  const mmlFiles = fs.existsSync(mmlDir)
    ? fs.readdirSync(mmlDir).filter((f) => f.endsWith(".json")).sort()
    : [];

  const parseThreeLens = (md: string): ThreeLensData => {
    const grab = (re: RegExp) => {
      const m = md.match(re);
      return m ? m[1].replace(/\s+/g, " ").trim() : "";
    };
    return {
      academia: grab(/^-\s+\*\*Academia[^*]*:\*\*\s*(.+)$/m),
      industrialLab: grab(/^-\s+\*\*Industrial Lab[^*]*:\*\*\s*(.+)$/m),
      industry: grab(/^-\s+\*\*Industry[^*]*:\*\*\s*(.+)$/m),
      gapDiagnosis: grab(/^-\s+\*\*Gap Diagnosis[^*]*:\*\*\s*(.+)$/m),
    };
  };

  const extractSubtopics = (md: string, preciseTerms: Array<{ term: string; plain_anchor: string }>): string[] => {
    const numbered = Array.from(md.matchAll(/^\d+\.\s+\*\*([^*:]+?):?\*\*/gm), (m) => m[1].trim().replace(/:$/, ""));
    if (numbered.length > 0) return numbered.slice(0, 6);
    const skip = ["slug", "wave", "fundamental", "primary", "pinned", "academia", "industrial lab", "industry", "gap diagnosis"];
    const bullets = Array.from(md.matchAll(/^-\s+\*\*([^*:]+?):?\*\*/gm), (m) => m[1].trim().replace(/:$/, ""))
      .filter((s) => !skip.some((p) => s.toLowerCase().startsWith(p)));
    if (bullets.length > 0) return bullets.slice(0, 6);
    return preciseTerms.map((t) => t.term).filter(Boolean).slice(0, 6);
  };

  const units: CourseUnit[] = mmlFiles.map((file, idx) => {
    const slug = file.replace(/\.json$/, "");
    const raw = JSON.parse(fs.readFileSync(path.join(mmlDir, file), "utf-8"));
    const labEntry = labBySlug.get(slug);
    const surveyPath = path.join(root, "research/deep-surveys", `${slug}.md`);
    const surveyMd = fs.existsSync(surveyPath) ? fs.readFileSync(surveyPath, "utf-8") : "";
    const limit = String(raw.why_ladder?.fundamental_limit ?? "boundary_constraint");
    const order = labEntry?.order ?? idx + 1;
    const preciseTerms = Array.isArray(raw.precise_terms) ? raw.precise_terms : [];

    return {
      slug,
      order,
      domainTrack: order <= 8 ? "core-foundations" : "industrial-frontiers",
      id: String(raw.id ?? `course_concept:${slug}`),
      title: String(raw.title ?? slug),
      question: String(raw.question_and_purpose ?? raw.title ?? ""),
      everydayWords: Array.isArray(raw.everyday_words) ? raw.everyday_words : [],
      layer1PlainAnswer: String(raw.layer_1_plain_answer ?? ""),
      whyLadder: {
        what_changed: String(raw.why_ladder?.what_changed ?? ""),
        why_it_helps: String(raw.why_ladder?.why_it_helps ?? ""),
        why_that_matters: String(raw.why_ladder?.why_that_matters ?? ""),
        fundamental_limit: limit,
        simple_picture: String(raw.why_ladder?.simple_picture ?? ""),
        disproof_test: String(raw.why_ladder?.disproof_test ?? ""),
      },
      familiarSituation: {
        example: String(raw.familiar_situation?.example ?? ""),
        what_analogy_does_not_preserve: String(raw.familiar_situation?.what_analogy_does_not_preserve ?? ""),
      },
      concepts: Array.isArray(raw.concepts) ? raw.concepts : [],
      relationships: Array.isArray(raw.relationships) ? raw.relationships : [],
      mechanism: Array.isArray(raw.mechanism) ? raw.mechanism : [],
      boundary: String(raw.boundary ?? ""),
      preciseTerms,
      subtopics: extractSubtopics(surveyMd, preciseTerms),
      threeLens: parseThreeLens(surveyMd),
      evidence: {
        source: String(raw.evidence?.source ?? `research/deep-surveys/${slug}.md`),
        inspection_scope: String(raw.evidence?.inspection_scope ?? "selected_sections_read"),
        what_proof_does_not_establish: String(raw.evidence?.what_proof_does_not_establish ?? ""),
        source_sha256: String(raw.evidence?.source_sha256 ?? ""),
      },
      challenge: String(raw.challenge ?? ""),
      transfer: {
        scenario: String(raw.transfer?.scenario ?? ""),
        question: String(raw.transfer?.question ?? ""),
      },
      rubric: {
        strong: String(raw.rubric?.strong ?? ""),
        partial: String(raw.rubric?.partial ?? ""),
        misconception: String(raw.rubric?.misconception ?? ""),
      },
      reviewStatus: String(raw.revision_data?.review_status ?? "draft_awaiting_meaning_review"),
      claimsAllowed: Boolean(raw.revision_data?.claims_allowed ?? false),
      lab: labEntry?.item ?? null,
      studioWorkspace: workspaceForLimit(limit, slug),
      surveySections: parseSurveyMarkdown(surveyMd),
      canonicalLesson: lessonByOrder.get(order) ?? null,
    };
  });

  units.sort((a, b) => a.order - b.order);

  const limits = Array.from(new Set(units.map((u) => u.whyLadder.fundamental_limit)));

  cachedManifest = {
    domainId: sd.domain_id ?? "apmonitor-interactive-control-engineering-concepts-research",
    sourceType: sd.source_type ?? "course",
    generatedAt: labData.generated_at ?? "",
    unitCount: units.length,
    labCount: labs.length,
    limits,
    units,
  };
  return cachedManifest;
}

export function buildSearchIndex(manifest: CourseManifest): SearchItem[] {
  const items: SearchItem[] = [
    { id: "ws-fleet", kind: "workspace", title: "Plant & Fleet Pulse", subtitle: "Studio · Triage heatmap, read-only historian connector, alarms", href: "/studio?workspace=fleet", tags: ["studio", "fleet", "alarms"] },
    { id: "ws-loop", kind: "workspace", title: "Loop Doctor", subtitle: "Studio · LPM, excitation support, unit cross-loop & Plant Cases", href: "/studio?workspace=loop-doctor", tags: ["studio", "loop", "historian"] },
    { id: "ws-safety", kind: "workspace", title: "Safety Shield", subtitle: "Studio · Layer C CBF-QP safety audit & falsifier gauges", href: "/studio?workspace=safety", tags: ["studio", "safety", "cbf"] },
    { id: "ws-econ", kind: "workspace", title: "Economic Twin", subtitle: "Studio · Bounded dispatch vs TOU tariffs & reserve floor", href: "/studio?workspace=economics", tags: ["studio", "economic", "dispatch"] },
    { id: "ws-drift", kind: "workspace", title: "Drift Guardian", subtitle: "Studio · Operating regime drift & evidence gaps", href: "/studio?workspace=drift", tags: ["studio", "drift", "regime"] },
    { id: "ws-research", kind: "workspace", title: "First Principles & Reliability Memory", subtitle: "Studio · Site Case Vault, audit trail & MML catalog", href: "/studio?workspace=research", tags: ["studio", "vault", "memory"] },
    { id: "pub-whitepaper", kind: "workspace", title: "First-Principles SOTA Technical Whitepaper", subtitle: "Print-ready synthesis · 6 limits, 16 labs, 2.5D inspector & Control OS", href: "/whitepaper", tags: ["whitepaper", "sota", "pdf", "architecture"] },
    { id: "pub-deck", kind: "workspace", title: "14-Slide Conference Keynote Deck", subtitle: "Interactive widescreen presentation · keyboard nav, 2.5D visuals & speaker notes", href: "/deck", tags: ["slides", "deck", "conference", "keynote"] },
    { id: "pub-assessment", kind: "workspace", title: "Diagnostic Mastery Workbench & Exam", subtitle: "8 real-world plant failure cases · 16-unit mastery matrix & SHA-256 record", href: "/assessment", tags: ["exam", "mastery", "assessment", "diagnostic"] },
    { id: "pub-api-ref", kind: "workspace", title: "Control OS API & OT/IT Reference", subtitle: "28 read-only FastAPI operations · curl commands, RBAC Vault & OpenAPI contract", href: "/api-reference", tags: ["api", "openapi", "curl", "rest", "connectors"] },
  ];

  for (const u of manifest.units) {
    items.push({
      id: `unit-${u.slug}`,
      kind: "unit",
      title: `Unit ${String(u.order).padStart(2, "0")}: ${u.lab?.topic ?? u.title}`,
      subtitle: `${u.whyLadder.fundamental_limit.replaceAll("_", " ")} · ${u.question}`,
      href: `/learn/${u.slug}`,
      tags: [u.whyLadder.fundamental_limit, ...u.everydayWords],
    });
    if (u.lab) {
      items.push({
        id: `lab-${u.lab.lab_id}`,
        kind: "lab",
        title: `${u.lab.lab_id} — Deterministic Verification Lab`,
        subtitle: u.lab.takeaway,
        href: `/projects#${u.slug}`,
        tags: [u.whyLadder.fundamental_limit, "lab", "verification"],
      });
    }
    for (const term of u.preciseTerms) {
      items.push({
        id: `term-${u.slug}-${term.term}`,
        kind: "term",
        title: term.term,
        subtitle: `${term.plain_anchor} (Unit ${String(u.order).padStart(2, "0")})`,
        href: `/learn/${u.slug}`,
        tags: [u.slug, term.term.toLowerCase()],
      });
    }
  }
  return items;
}
