# PROOFSAFE Architecture

## Context

PROOFSAFE demonstrates continuous safety-case evaluation for a hazardous-work permit. The application must make the compound-risk decision explainable, persist the supervisor's selected action, and remain deployable as one small service for a hackathon demo.

The deterministic risk engine is the safety-critical path. Guidance retrieval and the optional DeepSeek safety brief are informational only: neither can trigger, approve, or change an action.

```mermaid
flowchart LR
    U[Safety officer] --> W[React workbench]
    W -->|GET/POST /api/v1| A[Fastify API]
    A --> V[Zod request validation]
    V --> R[Deterministic risk engine]
    R --> C[Counterfactual action evaluator]
    C --> L[Append-only decision repository]
    A --> G[Cited guidance catalog]
    A -->|bounded numeric + enum evidence only| AI[DeepSeek safety brief]
    AI -->|validated JSON, approved source IDs only| W
    L --> D[(Mounted JSONL audit volume)]
    A -->|serves production build| W
```

## Request flow

```mermaid
sequenceDiagram
    participant O as Safety officer
    participant W as Workbench
    participant A as API
    participant E as Risk engine
    participant L as Audit log

    O->>W: Select an action for the current replay frame
    W->>A: POST /v1/decisions with idempotency key
    A->>A: Validate bounded synthetic snapshot and action
    A->>E: Apply counterfactual action and evaluate residual risk
    E-->>A: Risk score, state, factors, recommended actions
    A->>L: Append immutable decision record
    L-->>A: Stored record
    A-->>W: 201 decision + residual safety case
    W-->>O: Show recorded decision and remaining physical risk
```

## API contract

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/health` | Readiness, version, audit-store availability |
| `GET` | `/api/v1/replay` | Synthetic frames plus derived replay proof |
| `POST` | `/api/v1/evaluations` | Validate a snapshot and calculate an explainable safety case |
| `POST` | `/api/v1/ai/safety-brief` | Rate-limited, read-only explanation; DeepSeek gets only server-derived numeric/enum evidence |
| `POST` | `/api/v1/decisions` | Apply a named human-approved action and persist an immutable audit entry |
| `GET` | `/api/v1/decisions` | Read recent decision records with a bounded limit |
| `GET` | `/api/v1/guidance?q=` | Return cited, local guidance matches; never a legal determination |

Every decision write requires an `Idempotency-Key`; the AI brief route is separately limited to six requests per minute and two in-flight provider calls. The demo intentionally exposes only bounded synthetic inputs and does not connect to plant controls, SCADA, or emergency notification systems.

## Trade-offs

- **Single Fastify service instead of microservices:** simpler to demo, deploy, and debug. The boundary between API, engine, guidance, and repository still maps cleanly to future services.
- **Append-only JSONL audit repository instead of a database:** portable and inspectable for the prototype; a persistent volume is required. A production deployment should migrate this to a transactional, access-controlled database.
- **Deterministic local guidance search instead of an LLM/RAG runtime:** it provides traceable citations with no hallucinated safety instruction. A future RAG layer belongs behind the same read-only guidance interface.
- **Optional DeepSeek brief behind the API instead of browser-side AI:** keeps credentials server-side, constrains input to numeric/enum evidence, validates JSON output, and falls back to a deterministic brief on timeout or provider failure. It adds a paid external dependency, so a real deployment must authenticate the caller and apply a per-user quota.
- **Human approval instead of autonomous shutdown:** appropriate for a demo safety decision support system; actual intervention must be approved by plant policy and certified control systems.

## Assumptions

- All snapshots, workers, zones, permits, and benchmark labels are synthetic.
- The service runs behind HTTPS in deployment and receives a mounted writable audit directory.
- The frontend and API share one origin in production; development uses a local proxy.
- The guidance catalog is educational, not legal or operational compliance advice.
- A DeepSeek key is deployed as a server secret; it is never prefixed with `VITE_` or sent to the browser.

## Open questions

- Which authenticated identity provider will own supervisor roles in a production installation?
- Which certified data adapters are permitted to ingest SCADA, permit, and worker-location data?
- Which site-specific hazard analysis and regulatory review process will calibrate factors and escalation thresholds?
- Which identity, RBAC, and per-user quota model should protect paid AI requests in a multi-user deployment?
