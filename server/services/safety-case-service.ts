import { randomUUID } from "node:crypto";
import {
  ACTIONS,
  applyAction,
  detectSingleSensor,
  evaluateActions,
  evaluateReplay,
  evaluateRisk,
  REPLAY_FRAMES,
} from "../../src/risk-engine.js";
import type { DecisionRecord } from "../repositories/decision-repository.js";
import { DecisionRepository } from "../repositories/decision-repository.js";
import type { DecisionRequest, SafetyActionId, SafetySnapshot } from "../schemas.js";

type Evaluation = ReturnType<typeof evaluateRisk>;

function compactEvaluation(evaluation: Evaluation) {
  return {
    riskScore: evaluation.riskScore,
    state: evaluation.state,
    confidence: evaluation.confidence,
  };
}

export class SafetyCaseService {
  constructor(private readonly repository: DecisionRepository) {}

  evaluate(snapshot: SafetySnapshot) {
    const safetyCase = evaluateRisk(snapshot);
    return {
      safetyCase,
      baseline: detectSingleSensor(snapshot),
      actions: evaluateActions(snapshot),
    };
  }

  replay() {
    return {
      frames: REPLAY_FRAMES,
      proof: evaluateReplay(REPLAY_FRAMES),
    };
  }

  async recordDecision(input: DecisionRequest, idempotencyKey: string) {
    const original = this.evaluate(input.snapshot);
    const updatedSnapshot = applyAction(input.snapshot, input.actionId);
    const residual = this.evaluate(updatedSnapshot);
    const action = ACTIONS.find((candidate) => candidate.id === input.actionId);
    if (!action) throw new RangeError(`Unsupported action: ${input.actionId}`);

    const record: DecisionRecord = {
      id: randomUUID(),
      idempotencyKey,
      createdAt: new Date().toISOString(),
      actor: input.actor,
      synthetic: true,
      action: { id: action.id, label: action.label },
      snapshot: input.snapshot,
      originalRisk: compactEvaluation(original.safetyCase),
      residualRisk: compactEvaluation(residual.safetyCase),
    };
    const persisted = await this.repository.findOrAppend(record);
    if (!persisted.created) {
      return {
        record: persisted.record,
        idempotentReplay: true,
        updatedSnapshot: applyAction(persisted.record.snapshot as SafetySnapshot, persisted.record.action.id as SafetyActionId),
      };
    }
    return {
      record: persisted.record,
      idempotentReplay: false,
      updatedSnapshot,
      safetyCase: residual.safetyCase,
      baseline: residual.baseline,
      actions: residual.actions,
    };
  }

  async recentDecisions(limit: number) {
    return this.repository.list(limit);
  }
}
