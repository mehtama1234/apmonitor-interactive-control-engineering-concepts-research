export type Run = {
  lab_id: string;
  topic: string;
  fundamental_limit: string;
  plain_explanation: string;
  metrics: Record<string, number | boolean>;
  t: number[];
  naive_series: (number | null)[];
  control_os_series: (number | null)[];
  limit_line: (number | null)[];
  channels: Record<string, number[]>;
  experiment: {
    parameter: string;
    default: number;
    value: number;
    min: number;
    max: number;
    axis: string;
    signal: string;
  };
};
export type Card = {
  id: string;
  title: string;
  layer_1_plain_answer: string;
  revision_data: { review_status: string; claims_allowed: boolean };
  why_ladder: { disproof_test: string; simple_picture: string };
};
export type Catalog = {
  cards: Card[];
  papers: { title: string; url: string; pin: string }[];
  labs: { lab_id: string; topic: string; fundamental_limit: string }[];
};
export type Tick = {
  t: number;
  state: {
    soc: number;
    reserve_floor: number;
    fault: string;
    mahalanobis: number;
    vm_gate: string;
  };
  os_mode: string;
  u_nom: number;
  u_safe: number;
  cbf_intervened: boolean;
  clamped: boolean;
  active_limit: string | null;
};
export const origin =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(origin + "/api/v1/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(3500),
  });
  if (!response.ok) throw Error("Request failed (" + response.status + ")");
  return response.json();
}
export async function snapshot<T>(name: string): Promise<T> {
  const response = await fetch("./demo/" + name + ".json");
  if (!response.ok) throw Error("Snapshot unavailable");
  return response.json();
}
