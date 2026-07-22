import test from "node:test";
import assert from "node:assert/strict";
import {
  REPLAY_FRAMES,
  applyAction,
  detectSingleSensor,
  evaluateActions,
  evaluateReplay,
  evaluateRisk,
  makeSnapshot,
  runBenchmark,
} from "./risk-engine.js";

test("safe permit stays below advisory threshold", () => {
  const result = evaluateRisk(makeSnapshot());
  assert.equal(result.state, "safe");
  assert.equal(result.singleSensorTriggered, false);
});

test("compound condition triggers before the hard gas alarm", () => {
  const frame = REPLAY_FRAMES[2];
  const result = evaluateRisk(frame);
  assert.ok(result.riskScore >= 65);
  assert.equal(detectSingleSensor(frame).triggered, false);
  assert.ok(result.factors.some((factor) => factor.id === "compound-coupling"));
});

test("untrusted evidence lowers confidence", () => {
  const fresh = evaluateRisk(makeSnapshot());
  const stale = evaluateRisk(makeSnapshot({
    sensors: [{ ...makeSnapshot().sensors[0], freshnessSeconds: 320, calibrated: false }],
  }));
  assert.ok(stale.confidence < fresh.confidence);
  assert.ok(stale.factors.some((factor) => factor.id === "untrusted-evidence"));
});

test("counterfactual actions reduce risk and rank the best action first", () => {
  const frame = REPLAY_FRAMES[2];
  const current = evaluateRisk(frame);
  const actions = evaluateActions(frame);
  assert.equal(actions[0].id, "pause-permit");
  assert.ok(actions[0].residualRisk < current.riskScore);
  assert.equal(evaluateRisk(applyAction(frame, "pause-permit")).state, "advisory");
});

test("synthetic replay measures a ten-minute lead over a hard threshold", () => {
  assert.deepEqual(evaluateReplay(), {
    engineMinute: 10,
    baselineMinute: 20,
    leadTimeMinutes: 10,
  });
});

test("benchmark is derived from ten labeled synthetic cases", () => {
  const benchmark = runBenchmark();
  assert.equal(benchmark.sampleSize, 10);
  assert.equal(benchmark.hazardCount, 5);
  assert.equal(benchmark.engineRecall, 80);
  assert.equal(benchmark.baselineRecall, 40);
  assert.equal(benchmark.engineFalsePositives, 0);
});

test("unknown actions fail at the trust boundary", () => {
  assert.throws(() => applyAction(makeSnapshot(), "auto-shutdown"), /Unknown action/);
});
