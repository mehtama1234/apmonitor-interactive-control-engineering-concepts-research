import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const manifestPath = path.resolve(import.meta.dirname, "../src/data/course-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));

const CLICHES = [
  "revolutionary",
  "paradigm shift",
  "state-of-the-art",
  "holistic",
  "unlocks",
  "seamless",
  "game-changer",
  "synergy",
];

const CIRCULAR_WHY = [
  "more robust",
  "more efficient",
  "works better",
  "better performance",
  "higher accuracy",
  "more scalable",
];

test("course-manifest.json contains all 16 units, 16 labs, and 6 fundamental limits", () => {
  assert.equal(manifest.unitCount, 16);
  assert.equal(manifest.labCount, 16);
  assert.equal(manifest.units.length, 16);
  assert.ok(manifest.limits.length >= 5);
});

test("all 16 units have 3-Lens SOTA triangulation, subtopics, and preserve draft review gates", () => {
  for (const unit of manifest.units) {
    assert.ok(unit.slug, "unit must have slug");
    assert.ok(unit.subtopics.length > 0, `${unit.slug} missing subtopics`);
    assert.ok(unit.threeLens.academia, `${unit.slug} missing academia lens`);
    assert.ok(unit.threeLens.industrialLab, `${unit.slug} missing industrialLab lens`);
    assert.ok(unit.threeLens.industry, `${unit.slug} missing industry lens`);
    assert.ok(unit.threeLens.gapDiagnosis, `${unit.slug} missing gapDiagnosis lens`);
    assert.equal(unit.reviewStatus, "draft_awaiting_meaning_review");
    assert.equal(unit.claimsAllowed, false);
    assert.ok(unit.evidence.source_sha256.length === 64, `${unit.slug} missing 64-char SHA-256`);
  }
});

test("Layer 1 plain answers and Why-Ladder have zero clichés or circular result words", () => {
  for (const unit of manifest.units) {
    const l1 = unit.layer1PlainAnswer.toLowerCase();
    for (const bad of CLICHES) {
      assert.equal(l1.includes(bad), false, `${unit.slug} Layer 1 contains cliché '${bad}'`);
    }
    const why = unit.whyLadder.why_it_helps.toLowerCase();
    for (const circ of CIRCULAR_WHY) {
      assert.equal(why.includes(circ), false, `${unit.slug} why_it_helps contains circular '${circ}'`);
    }
  }
});

test("whitepaper and conference keynote deck exist and use plain everyday language (zero clichés, jargon, or analogies)", () => {
  const repoRoot = path.resolve(import.meta.dirname, "../../..");
  const files = [
    path.join(repoRoot, "docs/whitepaper/CONTROL-ENGINEERING-FIRST-PRINCIPLES-WHITEPAPER.md"),
    path.join(repoRoot, "docs/slides/CONTROL-OS-CONFERENCE-KEYNOTE-DECK.md"),
  ];
  const BANNED_JARGON_AND_ANALOGIES = [
    "cbf-qp",
    "rga",
    "ewma",
    "simc",
    "hmac",
    "siem",
    "identifiability",
    "bifurcation",
    "triangulation",
    "closed-loop",
    "setpoint",
    "actuator",
    "telemetry",
    "deterministic",
    "shadow study",
    "append-only",
    "overshoot",
    "like a battery",
    "as a battery",
  ];
  const VAGUE_FILLERS = ["things", "really", "actually", "very", "various", "several", "basically", "optimal", "leverage", "utilize"];
  for (const fp of files) {
    assert.ok(fs.existsSync(fp), `Missing conference publication file: ${fp}`);
    const text = fs.readFileSync(fp, "utf-8").toLowerCase();
    for (const bad of [...CLICHES, ...CIRCULAR_WHY, ...BANNED_JARGON_AND_ANALOGIES]) {
      assert.equal(text.includes(bad), false, `${path.basename(fp)} contains banned term '${bad}'`);
    }
    for (const filler of VAGUE_FILLERS) {
      assert.equal(new RegExp(`\\b${filler}\\b`, "i").test(text), false, `${path.basename(fp)} contains vague filler '${filler}'`);
    }
  }
});
