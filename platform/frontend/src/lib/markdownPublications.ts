import fs from "node:fs";
import path from "node:path";

export type MarkdownSlide = {
  index: number;
  title: string;
  bullets: string[];
  presenterNote: string;
};

export type MarkdownDeckData = {
  title: string;
  subtitle: string;
  sourcePath: string;
  slides: MarkdownSlide[];
};

export type MarkdownWhitepaperSection = {
  heading: string;
  paragraphs: string[];
  bullets: string[];
};

export type MarkdownWhitepaperData = {
  title: string;
  dek: string;
  sourcePath: string;
  sections: MarkdownWhitepaperSection[];
};

function findRepoRoot(): string {
  const candidates = [
    path.resolve(process.cwd(), "../.."),
    path.resolve(process.cwd(), ".."),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "docs/lessons")) && fs.existsSync(path.join(dir, "docs/slides"))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), "../..");
}

function stripMarkdownEmphasis(line: string): string {
  return line.replace(/`([^`]+)`/g, "$1").trim();
}

export function loadDeckFromMarkdown(relPath: string): MarkdownDeckData {
  const root = findRepoRoot();
  const fullPath = path.join(root, relPath);
  const raw = fs.readFileSync(fullPath, "utf-8");

  const titleMatch = raw.match(/^#\s+(.+)$/m);
  const subtitleMatch = raw.match(/^\*([^*]+)\*$/m);

  const chunks = raw.split(/^##\s+/m).slice(1);
  const slides: MarkdownSlide[] = chunks.map((chunk, idx) => {
    const lines = chunk.split(/\r?\n/);
    const title = lines[0].trim();
    const bullets: string[] = [];
    let presenterNote = "";

    for (const rawLine of lines.slice(1)) {
      const line = rawLine.trim();
      if (!line || line === "---") continue;
      if (line.startsWith("- **Presenter Note:**")) {
        presenterNote = stripMarkdownEmphasis(line.replace(/^- \*\*Presenter Note:\*\*\s*/, ""));
      } else if (line.startsWith("- ")) {
        bullets.push(stripMarkdownEmphasis(line.slice(2)));
      }
    }

    return {
      index: idx + 1,
      title,
      bullets,
      presenterNote,
    };
  });

  return {
    title: titleMatch ? titleMatch[1].trim() : relPath,
    subtitle: subtitleMatch ? subtitleMatch[1].trim() : "",
    sourcePath: relPath,
    slides,
  };
}

export function loadWhitepaperFromMarkdown(
  relPath = "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md",
): MarkdownWhitepaperData {
  const root = findRepoRoot();
  const fullPath = path.join(root, relPath);
  const raw = fs.readFileSync(fullPath, "utf-8");

  const titleMatch = raw.match(/^#\s+(.+)$/m);
  const dekMatch = raw.match(/^\*([^*]+)\*$/m);

  const chunks = raw.split(/^##\s+/m).slice(1);
  const sections: MarkdownWhitepaperSection[] = chunks.map((chunk) => {
    const lines = chunk.split(/\r?\n/);
    const heading = lines[0].trim();
    const paragraphs: string[] = [];
    const bullets: string[] = [];

    for (const rawLine of lines.slice(1)) {
      const line = rawLine.trim();
      if (!line || line === "---" || line.startsWith("<!--") || line.startsWith("|")) continue;
      if (line.startsWith("- ") || /^\d+\.\s+/.test(line)) {
        bullets.push(line.replace(/^[-*]\s+|^\d+\.\s+/, "").trim());
      } else {
        paragraphs.push(line);
      }
    }

    return { heading, paragraphs, bullets };
  });

  return {
    title: titleMatch ? titleMatch[1].trim() : relPath,
    dek: dekMatch ? dekMatch[1].trim() : "",
    sourcePath: relPath,
    sections,
  };
}
