# PROOFSAFE judge package

This package is written for ET AI Hackathon 2.0, Problem Statement 1. It keeps the story simple: the safety officer needs one defensible answer to “is this permit still safe, why, and what should I do next?”

## 1. Product claim

PROOFSAFE turns a hazardous-work permit into a continuously revalidated safety case. It combines gas readings, permit state, equipment condition, worker proximity, shift handover, and evidence freshness. The important detection is compound risk: the case can become dangerous before any one sensor crosses its hard alarm.

## 2. Five-minute demo script

1. **0:00–0:30 — human problem.** “A permit is not a one-time approval. Conditions change while work is happening. A gas reading, an active confined-space permit, maintenance, and a shift handover may look acceptable separately but become dangerous together.”
2. **0:30–1:20 — baseline.** Point to Zone B-04, the permit badge, and the live status. Explain that this is a labeled synthetic replay, not a claim about a live plant.
3. **1:20–2:10 — compound proof.** Click **Run synthetic replay**, then pause at 14:35. Say: “The baseline single-sensor detector still says clear, yet the compound engine has reached Emergency because five evidence families now agree.”
4. **2:10–3:00 — explainability.** Open the causal evidence chain. Read the gas, permit, maintenance, proximity, and shift cards. Then show the projected outcomes for the four actions.
5. **3:00–3:40 — human approval.** Apply **Pause hot work**. Point to the risk change from 100 to 56 and the state change from Emergency to Warning. The system recommends; a named safety officer approves.
6. **3:40–4:20 — audit.** Show the new decision record. Explain that the API persists the actor, action, original risk, residual risk, and idempotency key so a retry cannot duplicate the decision.
7. **4:20–4:50 — cited guidance.** Search “confined space gas ventilation”. Open the DGFASLI source link. State the disclaimer: the panel is cited reference retrieval, not a legal determination; site rules and SOPs still govern.
8. **4:50–5:00 — honest close.** “In this 10-case synthetic benchmark, the engine catches 80% of labeled compound cases versus 40% for the single-sensor baseline. The replay shows a derived 10-minute lead. We would validate thresholds, authentication, certified sensors, and fail-safe integrations before production.”

## 3. Evidence to say out loud

- **Replay:** 10-minute derived lead; at 14:35 the baseline is still clear while the engine is Emergency at 100/100.
- **Action counterfactual:** pausing hot work reduces projected risk from 100 to 56 in the replay.
- **Synthetic benchmark:** 10 labeled cases; compound-engine recall 80%, baseline recall 40%; engine false positives 0% in this small fixture.
- **Trust model:** fresh telemetry, permit validity, maintenance state, worker proximity, and shift handover are scored separately before correlation.

Do not present these numbers as plant safety guarantees. They are reproducible fixture outputs from `src/risk-engine.js` and are labelled synthetic in the UI, README, and deck.

## 4. Submission checklist

- `PROOFSAFE_submission_deck.pptx` — generated from the deck outline and verified by the presentation validator.
- `docs/architecture.md` — context, API contracts, flowchart, sequence, tradeoffs, and open questions.
- `docs/adr/ADR-001-single-service-audit-log.md` — persistence and deployment decision record.
- `Dockerfile`, `render.yaml`, `.env.example` — reproducible deployment path.
- `src/risk-engine.test.js`, `server/app.test.ts`, `server/guidance.test.ts` — automated proof.
- This file — the spoken walkthrough and claim boundaries.
