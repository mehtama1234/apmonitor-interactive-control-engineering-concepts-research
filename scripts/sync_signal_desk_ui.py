#!/usr/bin/env python3
"""Package a slim offline subset (core, industrial, charts) of @mehtama1234/signal-desk-ui
from a built local signal-desk-ui checkout into platform/frontend/vendor/.

Usage:
  python3 scripts/sync_signal_desk_ui.py /path/to/signal-desk-ui
"""

import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

EXCLUDED_TYPE_DIRS = {
    "boards", "flow", "three", "maps", "finance", "admin", "apps", "story",
    "email", "workspace", "editor", "native", "media", "languages", "spots",
    "conferences", "research", "vision", "robotics", "careers", "company",
    "creative", "decide", "devtools", "diagrams", "gen", "grids", "markets",
    "meetings", "micro", "plan", "portfolio", "quality", "reference", "rsviews",
    "scenes", "sciences", "scripts", "supply", "surfaces", "systems", "talks", "time",
}


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python3 scripts/sync_signal_desk_ui.py /path/to/signal-desk-ui")
    kit = Path(sys.argv[1]).resolve()
    dist = kit / "dist"
    if not (dist / "signal-desk-ui.js").exists():
        raise SystemExit(f"Expected built dist/ in {kit}. Run npm run build there first.")

    repo_root = Path(__file__).resolve().parent.parent
    out_dir = repo_root / "platform" / "frontend" / "vendor"
    out_dir.mkdir(parents=True, exist_ok=True)

    kit_pkg = json.loads((kit / "package.json").read_text(encoding="utf-8"))
    version = kit_pkg["version"]

    seen: set[Path] = set()
    queue = [dist / "signal-desk-ui.js", dist / "industrial.js", dist / "charts.js"]
    imp_re = re.compile(r"""(?:(?:from|import)\s+|import\s*\(\s*)["'](\.[^"']+\.js)["']""")
    while queue:
        p = queue.pop().resolve()
        if p in seen or not p.exists():
            continue
        seen.add(p)
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for m in imp_re.findall(txt):
            queue.append((p.parent / m).resolve())

    with tempfile.TemporaryDirectory() as tmp:
        pkg_root = Path(tmp) / "package"
        pkg_root.mkdir()
        for p in seen:
            rel = p.relative_to(dist)
            dst = pkg_root / "dist" / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dst)

        for css_rel in ["tokens.css", "css/core.css", "css/industrial.css", "css/charts.css"]:
            src = dist / css_rel
            if src.exists():
                dst = pkg_root / "dist" / css_rel
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dst)

        types_root = dist / "types"
        if types_root.exists():
            for dts in types_root.rglob("*.d.ts"):
                rel = dts.relative_to(dist)
                parts = rel.parts
                if len(parts) >= 3 and parts[1] == "types" and parts[2] in EXCLUDED_TYPE_DIRS:
                    continue
                dst = pkg_root / "dist" / rel
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(dts, dst)

        slim_pkg = {
            "name": "@mehtama1234/signal-desk-ui",
            "version": version,
            "description": "Slim offline subset (core, industrial, charts) of @mehtama1234/signal-desk-ui for Control OS Studio",
            "type": "module",
            "sideEffects": ["**/*.css"],
            "main": "./dist/signal-desk-ui.js",
            "module": "./dist/signal-desk-ui.js",
            "types": "./dist/types/core.d.ts",
            "peerDependencies": kit_pkg.get("peerDependencies", {"react": "^18 || ^19", "react-dom": "^18 || ^19"}),
            "exports": {
                ".": {"types": "./dist/types/core.d.ts", "import": "./dist/signal-desk-ui.js"},
                "./industrial": {"types": "./dist/types/industrial/index.d.ts", "import": "./dist/industrial.js"},
                "./charts": {"types": "./dist/types/charts/index.d.ts", "import": "./dist/charts.js"},
                "./tokens.css": "./dist/tokens.css",
                "./css/core.css": "./dist/css/core.css",
                "./css/industrial.css": "./dist/css/industrial.css",
                "./css/charts.css": "./dist/css/charts.css",
            },
        }
        (pkg_root / "package.json").write_text(json.dumps(slim_pkg, indent=2) + "\n", encoding="utf-8")

        tgz = out_dir / f"signal-desk-ui-{version}.tgz"
        subprocess.run(["tar", "-czf", str(tgz), "-C", tmp, "package"], check=True)
        print(f"Created {tgz} ({tgz.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
