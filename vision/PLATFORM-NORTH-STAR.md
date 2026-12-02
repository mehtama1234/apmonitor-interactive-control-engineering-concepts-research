# North star for the Control OS

Give the engineer facing a recurring control problem the evidence to choose the next action. Give the next shift a record of whether the process improved after the team acted.

Success means the engineer reaches a defensible disposition sooner and makes fewer unnecessary investigations. For each field case, preserve what the engineer would have checked independently, what Loop Doctor proposed, what the team actually learned and what changed afterward. An unresolved case remains part of the evidence. The first release earns its place when these records show where its advice saves work and where an experienced operator makes the better call.

## First user and decision

Start in the weekly reliability review of a continuous-process unit. The controls engineer brings the trends, the operator knows the operating intent, and maintenance knows what happened at the valve. They need to decide whether to inspect an actuator, investigate an upstream disturbance, examine controller configuration, or collect another observation. A plausible explanation can still send the wrong person to work.

Existing products already offer loop-health scoring, tuning suggestions and valve diagnostics. The commercial hypothesis is that teams will value a portable case linking the particular evidence, a competing explanation, the action owner and a comparable follow-up. Validate this against the site's current tools and its experienced staff. The practitioner survey identifies corrective action and prioritization as concerns; it predates current commercial offerings. [Practitioner survey](https://doi.org/10.1016/j.jprocont.2015.11.002) · [PlantESP guide](https://help.controlstation.com/s/article/PlantESP-User-Guide) · [Emerson's expert review workflow](https://www.emerson.com/is/content/emerson/en/systems-and-software/deltav-distributed-control-system-dcs/product-data-sheets/documents/deltav-loop-service.pdf)

## Three responsibilities in one case

| Responsibility | What the team receives |
| --- | --- |
| A — Diagnose | A bounded operating window, signal provenance, competing explanations, missing observations and a check that could disprove each explanation. |
| B — Choose | A proposed next action, the team's actual decision, an owner and an outcome criterion agreed before reviewing the follow-up. |
| C — Respect constraints | An explicit distinction between controller request, selected command and measured travel. Plant personnel retain authority to investigate, change or defer. |

The first workflow accepts offline exports. It has no plant connection. Follow-up measures observed changes under comparable conditions. A different grade, materially different load, sparse AUTO coverage or absent quality data can leave the question open. An operator's correction belongs alongside the quantitative evidence.

## What must be earned

Measure time to a defensible disposition, incorrect interventions, repeat incidents and voluntary reuse. The 16 deterministic labs explain failure mechanisms and test implementation behavior. Field effectiveness and willingness to pay require evidence from site partners. The safety, economic and drift workspaces provide examples for later expansion when recurring site cases justify investment.

Start with the [pilot roadmap](ROADMAP.md) and [Loop Doctor workflow](north-star-products/01-loop-doctor-copilot.md). The [system design](architecture/SYSTEM-DESIGN-CONTROL-OS.md), [studio design](architecture/FRONTEND-CONTROL-ROOM-SPEC.md) and [original implementation handoff](architecture/CODEX-HANDOFF-SPEC.md) describe the research platform and its simulation workspaces.
