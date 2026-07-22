# PROOFSAFE

PROOFSAFE is a judge-ready prototype for Problem Statement 1 of the ET AI Hackathon 2026. It turns a hazardous-work permit into a live safety case that is continuously revalidated against plant conditions.

## Why this version is stronger

The official brief already asks for multi-agent monitoring, RAG, heatmaps, and automated response. Those features alone are easy to copy. PROOFSAFE competes on trust and decision quality:

- It scores evidence quality, freshness, and calibration instead of treating every sensor as equally reliable.
- It shows the exact compound conditions that increased risk.
- It ranks counterfactual actions by risk reduction and operating cost.
- It keeps a human approval boundary for safety-critical action.
- It derives its demo claims from labeled synthetic scenarios and clearly says so.

The deterministic risk engine remains in the safety-critical path. A future language model can summarize regulations and evidence, but it cannot invent a shutdown decision.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite frontend proxies `/api` to the Fastify service on port 8787. The app is intentionally synthetic-demo-only: no plant credentials or external sensor feed is required.

### Optional DeepSeek safety brief

The AI brief is an on-demand explanation layer. It is not in the safety-critical decision path and never receives a key in the browser.

```bash
cp .env.example .env
# add DEEPSEEK_API_KEY in .env
npm run dev
```

The server loads `.env` locally; Docker and Render should receive `DEEPSEEK_API_KEY` through their secret settings. Keep the key out of source control and rotate any credential that was shared in chat or another public place.

For a production-mode local smoke test:

```bash
npm run build
npm start
```

Then open `http://localhost:8787`.

Docker is also included:

```bash
docker build -t proofsafe .
docker run --rm -p 8787:8787 -v proofsafe-data:/app/data proofsafe
```

## Verify

```bash
npm test
npm run build
npm run check
npm audit --omit=dev
```

The test suite covers safe operation, compound detection, evidence trust, counterfactual action ranking, replay lead time, the synthetic benchmark, API validation, atomic idempotent decision writes, audit persistence, guidance retrieval, and DeepSeek JSON/fallback handling with mocked provider calls.

## Demo flow

1. Start the synthetic replay from the hero.
2. Watch Zone B-04 move from safe to critical while the baseline gas alarm still says clear.
3. Open the causal evidence chain and explain why no single input was decisive.
4. Compare the four interventions and apply **Pause permit**.
5. Show that administrative exposure falls while residual physical risk remains visible.
6. Close with the honest benchmark: 10 labeled synthetic cases, 80% compound-engine recall, 40% single-sensor recall, and a derived 10-minute lead in the replay.

## API surface

| Route | Purpose |
| --- | --- |
| `GET /api/v1/health` | Readiness and synthetic safety mode |
| `GET /api/v1/replay` | Labeled replay frames and derived lead time |
| `POST /api/v1/evaluations` | Re-evaluate a bounded safety snapshot |
| `POST /api/v1/ai/safety-brief` | Generate one rate-limited, DeepSeek-backed explanation from server-generated evidence |
| `POST /api/v1/decisions` | Record a human-approved action with an `Idempotency-Key` |
| `GET /api/v1/decisions?limit=8` | Read the append-only decision trail |
| `GET /api/v1/guidance?q=...` | Return ranked, cited reference sources |

The decision endpoint is deliberately idempotent so a retry cannot double-apply a safety action. The demo owns the actor label server-side and serializes `find-or-append` so concurrent retries create only one record. The JSONL audit file is a transparent demo repository; replace it with a transactional database and add operator authentication/RBAC before a real deployment.

## Evidence and compliance boundary

The guidance panel links to public reference material: DGFASLI's Factories Act PDF (Sections 36 and 37), the OISD standards list entry for OISD-STD-105, and the DGFASLI FAQ describing State/UT factory-rule authority. The product paraphrases these sources and surfaces their links; it is not legal advice and does not claim OISD standards apply universally to steel plants.

Architecture decisions and API diagrams live in [`docs/architecture.md`](docs/architecture.md), with the persistence and AI-boundary choices recorded in [`docs/adr`](docs/adr). The judge-ready submission outline and demo script are in [`docs/submission-package.md`](docs/submission-package.md).

## Prototype boundary

All plant data, workers, permits, thresholds, and benchmark cases in this repository are synthetic. Production deployment requires site-specific hazard analysis, calibrated thresholds, redundant certified sensors, cybersecurity review, operator training, regulatory validation, and fail-safe integration with existing safety systems.
