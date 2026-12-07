export const titles = [
  "Plant & Fleet Pulse",
  "Loop Doctor",
  "Safety Shield",
  "Economic Twin",
  "Drift Guardian",
  "First Principles & Findings",
];
export const groups = [
  [13, 4, 12, 1],
  [1, 2, 3, 6, 11],
  [4, 9, 10, 14, 15],
  [13, 8, 5, 16],
  [12, 7],
  Array.from({ length: 16 }, (_, i) => i + 1),
];
export const limits = [
  "information",
  "waiting_or_movement",
  "feedback_or_delay",
  "sample_support",
  "boundary_constraint",
  "incentive_or_proxy_gap",
];
export function ShellNav({
  view,
  choose,
}: {
  view: number;
  choose: (n: number) => void;
}) {
  return (
    <nav aria-label="Control OS workspaces">
      <div className="brand">
        <strong aria-hidden="true">∿</strong>
        <span>Control OS</span>
      </div>
      <small>WORKSPACES</small>
      {titles.map((title, i) => (
        <button
          className="sd-btn sd-btn--quiet"
          key={title}
          aria-current={view === i ? "page" : undefined}
          onClick={() => choose(i)}
        >
          <span aria-hidden>{["▦", "⌁", "◇", "⌗", "∿", "≡"][i]}</span>
          {title}
        </button>
      ))}
    </nav>
  );
}
