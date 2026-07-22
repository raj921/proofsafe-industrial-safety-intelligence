# ADR-002: Server-side, read-only AI safety brief

**Status:** Accepted
**Date:** 2026-07-22
**Deciders:** PROOFSAFE hackathon team

## Context

The prototype needs a real AI capability for judge demonstration, but safety-critical permit decisions must remain explainable, deterministic, and independent of an external model. An API credential must never be bundled into the React client.

## Decision

Use DeepSeek only through a Fastify route that accepts a bounded synthetic snapshot. The server calculates the risk, action counterfactuals, and cited source set first, then sends a strict allowlist of numeric values and enums to `https://api.deepseek.com/chat/completions`. The service disables DeepSeek thinking mode for this short structured response, requests JSON output, Zod-validates it, permits only known guidance-source IDs, and returns a deterministic fallback if the key is absent, the request times out, or the provider response is invalid.

```mermaid
sequenceDiagram
    participant W as React workbench
    participant A as Fastify API
    participant E as Deterministic engine
    participant D as DeepSeek

    W->>A: POST /api/v1/ai/safety-brief (snapshot)
    A->>E: Calculate risk, factors, baseline, actions
    A->>A: Remove free text and build bounded evidence JSON
    A->>D: Rate-limited JSON request using server secret
    D-->>A: Read-only explanation JSON
    A->>A: Validate schema and source IDs
    A-->>W: Brief or deterministic fallback
    Note over E,W: Only E + named supervisor govern a safety action
```

## Consequences

### Positive

- The UI demonstrates a genuine LLM-backed explanation without exposing the credential.
- The model cannot choose an action ID, change a score, introduce a URL, or call a plant-control integration.
- Empty JSON, provider errors, and timeouts leave the workbench usable through a deterministic fallback.

### Negative

- AI explanations may add latency and cost.
- The current hackathon route is protected by a strict IP rate limit and concurrency cap, not production identity/RBAC.

## Trade-offs

- **Use fetch instead of a provider SDK:** Node 22 already supplies fetch, keeping the dependency surface small; this means the API envelope is explicitly maintained in this service.
- **No model-directed action:** it gives up autonomous orchestration to preserve a clear human and deterministic safety boundary.
- **No arbitrary document upload:** it avoids prompt-injection and source-provenance ambiguity at the cost of a smaller initial RAG scope.

## Assumptions

- The platform provides `DEEPSEEK_API_KEY` as a secret at runtime.
- `deepseek-v4-flash` is configured as the current fast model; the value remains environment-configurable.
- This is decision support for synthetic data only, not a compliance or control system.

## Open questions

- Which authenticated identity will be charged against a per-user AI quota in production?
- Which approved site documents can become a governed RAG corpus after security and legal review?
