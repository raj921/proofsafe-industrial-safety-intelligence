# ADR-001: Single service with an append-only prototype audit log

**Status:** Accepted
**Date:** 2026-07-22
**Deciders:** PROOFSAFE hackathon team

## Context

The prototype needs a real request boundary and recorded human decisions, but must remain deployable during a hackathon without database provisioning or safety-critical external integrations.

## Decision

Use a single Node/Fastify service to serve the built React app and `/api/v1` routes. Persist human-approved decisions in an append-only JSONL file stored on a mounted data volume. Validate every API payload with Zod and calculate safety risk only through the deterministic risk engine.

## Consequences

### Positive

- One command and one container run the complete demo.
- Audit entries are readable and durable when the volume is retained.
- The safety-critical calculation is testable, explainable, and independent of an LLM.

### Negative

- JSONL does not offer concurrent-write guarantees across multiple replicas.
- Querying the audit log is intentionally bounded and unsuitable for high-volume production use.

### Risks

- A container without a mounted volume loses its audit history on redeploy.
- Public demo routes are rate-limited but are not a substitute for production authentication and authorization.
- The decision model requires site calibration before any real operational use.

## Alternatives considered

### PostgreSQL with Prisma

- **Pros:** transactional writes, concurrent access, richer queries.
- **Cons:** extra infrastructure, migrations, credentials, and demo setup.
- **Why rejected:** not necessary to prove the product's core safety-case workflow during the hackathon.

### Browser-only local storage

- **Pros:** no server setup.
- **Cons:** no API boundary, no shared audit source, weak evidence for an end-to-end product.
- **Why rejected:** it would leave the prototype as a frontend demonstration rather than a deployable workflow.
