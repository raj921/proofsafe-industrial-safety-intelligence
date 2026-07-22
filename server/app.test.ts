import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { REPLAY_FRAMES } from "../src/risk-engine.js";
import { buildApp } from "./app.js";

async function createTestApp(context: test.TestContext) {
  const dataDir = await mkdtemp(join(tmpdir(), "proofsafe-api-"));
  const app = await buildApp({ dataDir, serveStatic: false, logLevel: "silent" });
  context.after(async () => app.close());
  return app;
}

test("health and replay routes expose the synthetic demo contract", async (context) => {
  const app = await createTestApp(context);

  const health = await app.inject({ method: "GET", url: "/api/v1/health" });
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().safetyMode, "synthetic-demo-only");
  assert.equal(health.json().aiBrief, "not_configured");

  const replay = await app.inject({ method: "GET", url: "/api/v1/replay" });
  assert.equal(replay.statusCode, 200);
  assert.equal(replay.json().frames.length, 5);
  assert.equal(replay.json().proof.leadTimeMinutes, 10);
});

test("AI safety brief remains advisory when no server key is configured", async (context) => {
  const app = await createTestApp(context);
  const brief = await app.inject({
    method: "POST",
    url: "/api/v1/ai/safety-brief",
    payload: { snapshot: REPLAY_FRAMES[2] },
  });

  assert.equal(brief.statusCode, 200);
  assert.equal(brief.json().mode, "not_configured");
  assert.equal(brief.json().model, null);
  assert.match(brief.json().disclaimer, /read-only decision support/i);
});

test("evaluation validates its boundary and returns explainable safety output", async (context) => {
  const app = await createTestApp(context);

  const invalid = await app.inject({ method: "POST", url: "/api/v1/evaluations", payload: { snapshot: {} } });
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.json().error.code, "VALIDATION_ERROR");

  const valid = await app.inject({
    method: "POST",
    url: "/api/v1/evaluations",
    payload: { snapshot: REPLAY_FRAMES[2] },
  });
  assert.equal(valid.statusCode, 200);
  assert.equal(valid.json().safetyCase.state, "emergency");
  assert.equal(valid.json().baseline.triggered, false);
  assert.ok(valid.json().actions.length >= 4);
});

test("a human decision is idempotent, persisted, and retains residual risk", async (context) => {
  const app = await createTestApp(context);
  const request = {
    method: "POST" as const,
    url: "/api/v1/decisions",
    headers: { "idempotency-key": "decision-demo-0001" },
    payload: { snapshot: REPLAY_FRAMES[2], actionId: "pause-permit", actor: "Impersonated supervisor" },
  };

  const missingKey = await app.inject({ method: "POST", url: "/api/v1/decisions", payload: request.payload });
  assert.equal(missingKey.statusCode, 400);

  const created = await app.inject(request);
  assert.equal(created.statusCode, 201);
  assert.equal(created.json().record.originalRisk.state, "emergency");
  assert.equal(created.json().record.residualRisk.state, "advisory");
  assert.equal(created.json().updatedSnapshot.permit.status, "paused");

  const repeated = await app.inject(request);
  assert.equal(repeated.statusCode, 200);
  assert.equal(repeated.json().idempotentReplay, true);

  const records = await app.inject({ method: "GET", url: "/api/v1/decisions?limit=10" });
  assert.equal(records.statusCode, 200);
  assert.equal(records.json().records.length, 1);
  assert.equal(records.json().records[0].actor, "Demo safety officer");
});

test("concurrent idempotent decision requests append only one audit record", async (context) => {
  const app = await createTestApp(context);
  const request = {
    method: "POST" as const,
    url: "/api/v1/decisions",
    headers: { "idempotency-key": "concurrent-decision-0001" },
    payload: { snapshot: REPLAY_FRAMES[2], actionId: "pause-permit" },
  };

  const [first, second] = await Promise.all([app.inject(request), app.inject(request)]);
  assert.deepEqual([first.statusCode, second.statusCode].sort(), [200, 201]);

  const records = await app.inject({ method: "GET", url: "/api/v1/decisions?limit=10" });
  assert.equal(records.json().records.length, 1);
});
