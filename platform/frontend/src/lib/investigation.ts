export const observations = {
  "travel-stalled": "Selected output moved while measured travel held, then broke away",
  "travel-followed": "Measured travel followed the selected output through the excursion",
  "selection-differed": "The selector or override log explains a difference between requested and selected output",
  "upstream-led": "A measured upstream change preceded the process excursion at steady setpoint",
  "unavailable": "The requested observation is unavailable or its timing is uncertain",
} as const;

export type Observation = keyof typeof observations;
export type Finding = {
  observation: Observation;
  source: string;
  reviewer: string;
  recordedAt: string;
};

export function revise(findings: readonly Finding[]): string {
  const kinds = new Set(findings.map(f => f.observation));
  if (kinds.has("travel-stalled") && kinds.has("travel-followed"))
    return "Travel observations disagree. Reconcile timestamps, feedback linkage and subwindows before attributing the excursion.";
  const signals = ["travel-stalled", "upstream-led", "selection-differed"].filter(kind => kinds.has(kind as Observation));
  if (signals.length > 1)
    return "Several observations could explain this excursion. Reconstruct the event order before assigning a cause.";
  if (kinds.has("travel-stalled"))
    return "The selected command moved while travel held before breaking away. Review the positioner and mechanical linkage with maintenance. The trace alone cannot distinguish friction from lost motion.";
  if (kinds.has("selection-differed"))
    return "Check which selector or override owned the output at onset and whether its operation was intended.";
  if (kinds.has("upstream-led"))
    return "Compare upstream onset and process response across comparable events. Their time order supports investigating a disturbance.";
  if (kinds.has("travel-followed"))
    return "Measured travel tracked the selected command. Deprioritize sticking at the feedback point and compare upstream onset, flow response and sensor timing.";
  return "Keep the cause open. Obtain synchronized selected output and independent travel, or record why the evidence is unavailable.";
}
