"use client";
import { useEffect, useState } from "react";
import { getActivePlantCase, workspaceRecordsForCase } from "../lib/caseWorkspaceStore";
import type { CaseWorkspace, WorkspaceRecord } from "../lib/plantCase";

type RibbonState = {
  caseId: string;
  tag: string;
  unit: string;
  owner: string;
  baselineSha: string;
  workspaces: Partial<Record<CaseWorkspace, WorkspaceRecord>>;
};

const CASE_STORAGE_KEY = "loop-doctor.cases.v1";

function readActiveRibbonState(): RibbonState | null {
  if (typeof window === "undefined") return null;
  const activeId = getActivePlantCase();
  if (!activeId) return null;
  try {
    const raw = window.localStorage.getItem(CASE_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const review = Array.isArray(list)
      ? list.find((item) => item && typeof item === "object" && item.id === activeId)
      : undefined;
    let workspaces: Partial<Record<CaseWorkspace, WorkspaceRecord>> = {};
    try {
      workspaces = workspaceRecordsForCase(activeId);
    } catch {
      workspaces = {};
    }
    return {
      caseId: activeId,
      tag: typeof review?.tag === "string" && review.tag.trim() ? review.tag : "Untagged loop",
      unit: typeof review?.unit === "string" && review.unit.trim() ? review.unit : "Unspecified unit",
      owner: typeof review?.action?.owner === "string" && review.action.owner.trim() ? review.action.owner : "Unassigned",
      baselineSha: typeof review?.baseline?.sha256 === "string" ? review.baseline.sha256.slice(0, 12) : "",
      workspaces,
    };
  } catch {
    return null;
  }
}

export function ActiveCaseRibbon({ onOpenLoopDoctor }: { onOpenLoopDoctor: () => void }) {
  const [state, setState] = useState<RibbonState | null>(null);

  useEffect(() => {
    const refresh = () => setState(readActiveRibbonState());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 2500);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, []);

  if (!state) return null;

  const wsOrder: { key: CaseWorkspace; label: string }[] = [
    { key: "crossLoop", label: "Cross-Loop" },
    { key: "drift", label: "Drift" },
    { key: "safety", label: "Safety" },
    { key: "economic", label: "Economic" },
  ];

  return (
    <aside className="active-case-ribbon" aria-label="Active Plant Case context">
      <div className="active-case-ribbon__meta">
        <span className="sd-tag sd-tag--reading">ACTIVE PLANT CASE</span>
        <strong>{state.tag}</strong>
        <span>{state.unit}</span>
        <span>Owner: {state.owner}</span>
        {state.baselineSha && <code>sha256:{state.baselineSha}</code>}
      </div>
      <div className="active-case-ribbon__pills">
        {wsOrder.map(({ key, label }) => {
          const st = state.workspaces[key]?.status ?? "not_run";
          return (
            <span
              key={key}
              className={`sd-tag ${st === "completed" ? "sd-tag--reading" : st === "inconclusive" || st === "failed" ? "sd-tag--proposal" : ""}`}
            >
              {label}: {st.replaceAll("_", " ")}
            </span>
          );
        })}
        <button type="button" onClick={onOpenLoopDoctor}>
          Inspect dossier ↗
        </button>
      </div>
    </aside>
  );
}
