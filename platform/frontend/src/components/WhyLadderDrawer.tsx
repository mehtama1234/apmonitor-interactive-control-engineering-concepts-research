import { Card, Tick } from "../lib/api";
export function WhyLadderDrawer({
  card,
  frame,
  close,
}: {
  card?: Card;
  frame?: Tick;
  close: () => void;
}) {
  return (
    <aside className="drawer" aria-label="Why ladder">
      <button onClick={close}>Close ×</button>
      <small>AUDIT INSPECTOR</small>
      <h2>Why this result?</h2>
      {frame?.clamped && (
        <p>
          Layer C selected {frame.u_safe.toFixed(3)}. Layer B requested{" "}
          {frame.u_nom.toFixed(3)}. Active limit · {frame.active_limit}.
        </p>
      )}
      <h3>{card?.title}</h3>
      <p>{card?.layer_1_plain_answer}</p>
      <h3>Disproof test</h3>
      <p>{card?.why_ladder.disproof_test}</p>
      <small>{card?.revision_data.review_status.replaceAll("_", " ")}</small>
    </aside>
  );
}
