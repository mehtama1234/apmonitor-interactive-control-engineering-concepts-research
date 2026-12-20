"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { SearchItem } from "../lib/courseManifest";

export function SiteChrome({
  active,
  searchItems = [],
  children,
}: {
  active: "home" | "learn" | "projects" | "atlas" | "whitepaper" | "deck" | "assessment" | "platform" | "workspaces" | "studio" | "trust";
  searchItems?: SearchItem[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState("research-light");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("control-os.theme.v1");
      if (saved === "research-light" || saved === "research-dark" || saved === "pitch") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return searchItems.slice(0, 12);
    return searchItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q)),
      )
      .slice(0, 16);
  }, [query, searchItems]);

  function changeTheme(next: string) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem("control-os.theme.v1", next);
    } catch {}
  }

  return (
    <div className="sd-editorial-shell">
      <header className="marketing-nav sd-editorial-nav">
        <Link className="marketing-brand" href="/">
          ∿ CONTROL OS
        </Link>
        <nav aria-label="Primary navigation" className="sd-editorial-links">
          <Link href="/platform" aria-current={active === "platform" ? "page" : undefined}>
            Platform
          </Link>
          <Link href="/workspaces" aria-current={active === "workspaces" ? "page" : undefined}>
            Workspaces
          </Link>
          <Link href="/learn" aria-current={active === "learn" ? "page" : undefined}>
            Course &amp; Writeups
          </Link>
          <Link href="/projects" aria-current={active === "projects" ? "page" : undefined}>
            Labs
          </Link>
          <Link href="/atlas" aria-current={active === "atlas" ? "page" : undefined}>
            SOTA Atlas
          </Link>
          <Link href="/whitepaper" aria-current={active === "whitepaper" ? "page" : undefined}>
            Whitepaper
          </Link>
          <Link href="/deck" aria-current={active === "deck" ? "page" : undefined}>
            Keynote Deck
          </Link>
          <Link href="/assessment" aria-current={active === "assessment" ? "page" : undefined}>
            Mastery Exam
          </Link>
          <Link href="/trust" aria-current={active === "trust" ? "page" : undefined}>
            Trust
          </Link>
          {searchItems.length > 0 && (
            <button
              type="button"
              className="sd-btn sd-btn--secondary sd-btn--sm"
              onClick={() => setOpen(true)}
              aria-label="Open command search (Cmd+K)"
            >
              Search ⌘K
            </button>
          )}
          <select
            aria-label="Signal Desk theme"
            value={theme}
            onChange={(e) => changeTheme(e.target.value)}
            className="sd-theme-select"
          >
            <option value="research-light">Light</option>
            <option value="research-dark">Dark</option>
            <option value="pitch">Pitch</option>
          </select>
          <Link className="sd-btn sd-btn--primary sd-btn--sm" href="/studio">
            Studio ↗
          </Link>
        </nav>
      </header>

      <main className="sd-editorial-main">{children}</main>

      <footer className="marketing-footer sd-editorial-footer">
        <span>CONTROL OS · Signal Desk First-Principles Curriculum &amp; Decision Support</span>
        <span>
          <Link href="/learn">Course</Link> · <Link href="/projects">Labs</Link> ·{" "}
          <Link href="/atlas">Atlas</Link> · <Link href="/studio">Studio</Link> ·{" "}
          <Link href="/pilot">Pilot</Link> · <Link href="/study">Shadow study</Link>
        </span>
      </footer>

      {open && (
        <div
          className="sd-cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="sd-cmd-panel">
            <div className="sd-cmd-head">
              <input
                type="search"
                autoFocus
                placeholder="Search 16 units, formal terms, fundamental limits, labs, or Studio workspaces…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search curriculum and platform"
              />
              <button type="button" className="sd-btn sd-btn--quiet sd-btn--sm" onClick={() => setOpen(false)}>
                Esc
              </button>
            </div>
            <ul className="sd-cmd-list">
              {results.length === 0 ? (
                <li className="sd-cmd-empty">No matching units, terms, or labs found.</li>
              ) : (
                results.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="sd-cmd-item" onClick={() => setOpen(false)}>
                      <span className="sd-tag sd-tag--reading">{item.kind.toUpperCase()}</span>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.subtitle}</p>
                      </div>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
