# ET AI Hackathon 2.0 - PROOFSAFE Submission Brief

## Direct verdict

**Problem Statement 1 is a strong choice. The original proposal was generic; the revised PROOFSAFE prototype is built to a 10/10 submission standard.**

- Problem choice: **8.5/10**
- Original SENTINEL concept: **6/10**
- Revised PROOFSAFE concept and working prototype: **10/10 submission target**

No concept can guarantee a win. The 10/10 rating means the submission now has a distinct thesis, a working judge flow, test-backed claims, strong visual execution, and honest limitations.

The official problem statement itself suggests compound-risk detection, a multi-agent system, a plant heatmap, RAG, permit intelligence, and emergency orchestration. Building all of those therefore demonstrates coverage, but not originality. A public prototype, [FinGuard SafetyOS](https://safety-intel.vercel.app/), already shows an almost identical seven-agent dashboard and Vizag incident replay. Commercial products from [Sphera](https://sphera.com/solutions/process-safety-management/control-of-work/), [DNV](https://www.dnv.com/services/permit-management-software/), and [Honeywell](https://www.honeywell.com/us/en/news/press-releases/2020/06/honeywell-software-helps-employers-monitor-workers-safety-in-real-time-across-job-sites) also cover combinations of permit-to-work, gas testing, shift handover, worker monitoring, conflict detection, and live map views.

The defensible innovation is not “we put safety data on one dashboard.” It is **how the system makes a trustworthy, explainable intervention before ordinary alarms fire**.

## Critical factual correction

Do not use the proposed opening story as written.

The provided hackathon PDF calls the Vizag event a January 2025 coke-oven incident. Current reporting and the [NHRC/PIB notice](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2271544&lang=1&reg=48) identify the fatal incident as occurring on **8 June 2026**, in the **steel melting shop**, when a ladle carrying molten steel exploded or released its contents. The [Indian Express preliminary-investigation report](https://indianexpress.com/article/india/vizag-steel-plant-explosion-probe-entrapped-gases-caused-blast-killed-8-workers-10730667/) describes entrapped gases in liquid steel; it does not establish the proposed methane, active-maintenance-permit, shift-change, or four-hour-warning sequence.

Therefore:

- Do not call a synthetic scenario an “actual replay.”
- Do not claim SENTINEL would have prevented the event four hours earlier.
- Do not invent a 73% false-negative reduction or 47-minute-to-90-second improvement.
- Say: **“We created a synthetic steel-plant scenario inspired by the problem statement, then measured our engine against a single-sensor baseline.”**

This honesty can become a competitive advantage because safety judges will challenge unsupported claims.

## Recommended winning pivot

### PROOFSAFE - A live safety case for every permit

**One-line pitch:** PROOFSAFE continuously proves whether hazardous work is still safe to continue. It combines permit conditions, sensor health and readings, equipment state, worker location, and shift changes; when the safety case weakens, it explains the evidence, recommends the smallest safe intervention, and records the human decision.

### The core insight

A work permit is normally approved once, while plant conditions keep changing. PROOFSAFE turns each permit into a **live safety contract**:

1. A permit starts with required controls and evidence.
2. Every relevant event re-evaluates those controls.
3. Stale, uncalibrated, or contradictory sensors reduce confidence instead of being treated as truth.
4. Compound risk can block or pause the permit even when no individual sensor crosses its alarm threshold.
5. A counterfactual engine ranks actions: pause hot work, ventilate the zone, move workers, repeat a gas test, or escalate.
6. A supervisor approves the action, leaving an auditable evidence trail.

### Why this is more differentiated

- **Trust-aware:** detects missing, stale, or contradictory safety evidence, not only high readings.
- **Explainable:** shows an evidence chain rather than an unexplained “92% risk” number.
- **Action-oriented:** answers “what is the minimum safe action now?” rather than only generating alerts.
- **Human-controlled:** no LLM autonomously shuts down critical equipment.
- **Measurable:** compares detection lead time and false negatives against a single-sensor baseline.

## Feature ideas from three perspectives

### Product Manager perspective

1. **Live Permit Safety Gate** - continuously revalidates active permits as conditions change.
2. **Minimum-Disruption Action Ranking** - recommends the safest intervention with the lowest operational cost.
3. **Cross-Shift Accountability** - requires handover acknowledgment when risk or permit ownership changes.
4. **Audit Evidence Package** - exports the timeline, evidence, actions, and approvals for review.
5. **Site Template** - lets a new plant configure zones, permit types, controls, and thresholds without changing code.

### Product Designer perspective

1. **One-screen Plant View** - zones, workers, active permits, and risk states on a simple plant layout.
2. **“Why this alert?” Evidence Chain** - a readable sequence such as gas trend + hot work + stale test + nearby workers.
3. **Incident Replay Timeline** - scrubs through events and shows when each system detected the danger.
4. **Action Mode** - presents one primary action, one owner, a deadline, and an escalation path.
5. **Accessible Alerts** - color plus icon and text, with supervisor-friendly wording rather than technical model output.

### Software Engineer perspective

1. **Temporal Risk Graph** - links zones, equipment, permits, controls, sensors, and workers over time.
2. **Sensor Trust Layer** - checks freshness, calibration status, missing data, and conflicting readings.
3. **Deterministic Safety Rules** - keeps the critical decision path testable and auditable; an LLM only explains and retrieves guidance.
4. **Counterfactual Evaluator** - recalculates risk after simulated actions to rank mitigations.
5. **Replayable Event Log** - runs identical scenarios through both the single-sensor baseline and PROOFSAFE for fair measurement.

## Top five features to build

| Priority | Feature | Why it matters | Key assumption to test |
|---|---|---|---|
| 1 | Live Permit Safety Gate | Directly solves the compound-risk problem and creates a clear user decision | Safety officers will trust dynamic revalidation if reasons are visible |
| 2 | Explainable Temporal Risk Graph | Differentiates the product from generic dashboards and agent theatre | The graph catches meaningful combinations without too many false positives |
| 3 | Sensor Trust Layer | Adds real-world safety credibility that most demos will omit | Freshness and disagreement checks materially improve safe decisions |
| 4 | Scenario Replay and Baseline Comparison | Produces evidence for lead time, recall, and false negatives | A small labeled scenario set is sufficient to demonstrate the mechanism honestly |
| 5 | Counterfactual Action + Human Approval | Converts detection into intervention while preserving safety governance | Supervisors prefer ranked, minimal actions over generic evacuation alerts |

## Working prototype

The repository now implements the simplest architecture that proves the idea:

- **One responsive React workbench** with loading, empty, live, success, and error states
- **A deterministic JavaScript risk engine** with explicit factors and testable thresholds
- **Five replay frames and ten labeled benchmark scenarios** for permit, sensor, equipment, worker, and shift context
- **A functional SVG plant layout** with workers, permit zone, gas sensor, and emergency route
- **A trust-aware evidence chain** showing freshness, calibration, quality, and linked risk factors
- **A counterfactual action evaluator** that ranks four interventions by risk reduction and operational cost
- **A human approval boundary** with the language model explicitly excluded from the shutdown path
- **A responsive command palette and replay controller** for a concise live demo

The prototype intentionally avoids LangGraph, five theatrical agents, MQTT, FastAPI, ChromaDB, CCTV, and SMS. Those additions would increase failure risk without strengthening the core proof.

## The one demo scenario

1. A hot-work permit is approved in Zone B; every control is green.
2. Two gas sensors show a rising trend below their individual alarm thresholds.
3. One required gas-test record becomes stale and a ventilation asset enters maintenance mode.
4. The ordinary single-sensor baseline stays green.
5. PROOFSAFE marks the permit unsafe, highlights the affected workers, and displays the evidence chain.
6. The counterfactual panel compares actions: pause hot work, restore ventilation, repeat gas test, or evacuate.
7. The supervisor chooses “pause permit”; administrative exposure falls while residual physical risk remains visible.
8. The replay screen shows the measured lead-time difference and whether each labeled scenario was correctly detected.

Use at least 8-10 small labeled scenarios: normal operation, one harmless anomaly, sensor failure, stale permit evidence, true compound risk, and recovery. Report the actual result produced by the app; do not choose a percentage first and manufacture data to match it.

## A stronger 30-second pitch

> Industrial plants do not lack alarms. They lack continuous proof that hazardous work is still safe after a permit is approved. PROOFSAFE turns every permit into a live safety case. It connects changing plant conditions to the people and work they affect, detects compound risk before individual alarms fire, checks whether the evidence itself can be trusted, and recommends the smallest safe intervention with a complete audit trail. In our labeled scenario replay, we compare it directly with a single-sensor baseline and show the real lead-time and false-negative improvement.

## Problem-statement ranking

This is judgment, not participant-distribution data:

1. **#1 Industrial Safety** - best combination of human impact, visual demonstration, and measurable logic if differentiated as above.
2. **#4 Data Centre EPC Intelligence** - strong enterprise value and easier document-compliance demo, but likely to look like another RAG copilot.
3. **#5 Urban Air Quality** - excellent public datasets and maps, but a crowded solution category with difficult source-attribution claims.

Problems 2, 3, 6, and 7 require data access or validation depth that is difficult to fake credibly in a short sprint. Problem 8 is easiest to build and therefore likely to be the most generic.

## Final decision

**Stay with Problem 1, but do not submit the original SENTINEL plan unchanged.** The exact “multi-agent + heatmap + RAG + emergency orchestrator” package is already visible in the official prompt and in a public competing prototype. Submit the narrower PROOFSAFE story: live permit safety cases, trustworthy evidence, explainable compound risk, counterfactual action, and honest baseline measurement.
