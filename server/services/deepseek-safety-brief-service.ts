import { z } from "zod";
import { detectSingleSensor, evaluateActions, evaluateRisk } from "../../src/risk-engine.js";
import type { AppConfig } from "../config.js";
import { GUIDANCE_SOURCES, searchGuidance, type GuidanceSource } from "../guidance.js";
import type { SafetySnapshot } from "../schemas.js";

const modelBriefSchema = z.object({
  summary: z.string().trim().min(1).max(560),
  immediateFocus: z.array(z.string().trim().min(1).max(220)).min(1).max(3),
  decisionBoundary: z.string().trim().min(1).max(300),
  citedSourceIds: z.array(z.string().trim().min(1).max(96)).max(3).default([]),
});

type BriefMode = "deepseek" | "not_configured" | "deterministic_fallback";

export type SafetyBrief = {
  mode: BriefMode;
  model: string | null;
  generatedAt: string;
  summary: string;
  immediateFocus: string[];
  decisionBoundary: string;
  sources: GuidanceSource[];
  disclaimer: string;
};

type DeepSeekConfig = Pick<AppConfig, "deepSeekApiKey" | "deepSeekBaseUrl" | "deepSeekModel" | "deepSeekTimeoutMs">;
type Fetcher = typeof fetch;

const SAFETY_DISCLAIMER = "AI text is read-only decision support. The deterministic engine and a named safety officer remain the safety decision boundary. Confirm site rules and approved SOPs before any action.";
const FACTOR_CONTEXT: Record<string, string> = {
  "anomalous-trend": "gas trajectory is abnormal",
  "warning-band": "gas is in the warning band",
  "rising-rate": "gas trend is accelerating",
  "stale-gas-test": "permit gas-test evidence is stale",
  "ventilation-unavailable": "ventilation control is unavailable",
  "hot-work-gas": "hot work overlaps gas drift",
  "confined-space-gas": "confined-space entry overlaps gas drift",
  "ventilation-trend-coupling": "ventilation loss amplifies gas rise",
  "untrusted-evidence": "sensor evidence has reduced trust",
  "shift-handover": "shift handover is in progress",
  "exposed-workers": "workers remain linked to the permit zone",
  "compound-coupling": "multiple weak signals have coupled",
};

function sourceList(sourceIds: string[], fallback: GuidanceSource[]): GuidanceSource[] {
  const byId = new Map(GUIDANCE_SOURCES.map((source) => [source.id, source]));
  const requested = Array.from(new Set(sourceIds)).map((id) => byId.get(id)).filter((source): source is GuidanceSource => Boolean(source));
  return requested.length ? requested : fallback;
}

function evidenceFor(snapshot: SafetySnapshot) {
  const safetyCase = evaluateRisk(snapshot);
  const baseline = detectSingleSensor(snapshot);
  const recommendedActions = evaluateActions(snapshot).slice(0, 3).map((action) => ({
    id: action.id,
    label: action.label,
    projectedRisk: action.residualRisk,
    resultingState: action.resultingState,
  }));

  return {
    safetyCase,
    baseline,
    recommendedActions,
    promptSnapshot: {
      permit: {
        type: snapshot.permit.type,
        status: snapshot.permit.status,
        gasTestAgeMinutes: snapshot.permit.gasTestAgeMinutes,
      },
      equipment: { ventilation: snapshot.equipment.ventilation },
      sensors: snapshot.sensors.map((sensor) => ({
        value: sensor.value,
        warning: sensor.warning,
        alarm: sensor.alarm,
        trendPerMinute: sensor.trendPerMinute,
        freshnessSeconds: sensor.freshnessSeconds,
        calibrated: sensor.calibrated,
        quality: sensor.quality,
      })),
      shiftChangeMinutes: snapshot.shiftChangeMinutes,
      workerCount: snapshot.workerCount,
    },
  };
}

function fallbackBrief(snapshot: SafetySnapshot, mode: Exclude<BriefMode, "deepseek">): SafetyBrief {
  const evidence = evidenceFor(snapshot);
  const factors = evidence.safetyCase.factors.slice(0, 3);
  const guidance = searchGuidance(`${snapshot.permit.type.replaceAll("_", " ")} gas ventilation`, 2);
  const factorText = factors.length
    ? factors.map((factor) => factor.label.toLowerCase()).join(", ")
    : "no active compound-risk factor";

  return {
    mode,
    model: null,
    generatedAt: new Date().toISOString(),
    summary: `The deterministic safety case is ${evidence.safetyCase.state} at ${evidence.safetyCase.riskScore}/100. Its strongest visible inputs are ${factorText}. The single-sensor baseline is ${evidence.baseline.triggered ? "triggered" : "still clear"}.`,
    immediateFocus: factors.length
      ? factors.map((factor) => factor.detail)
      : ["Continue to monitor the bounded synthetic inputs and re-evaluate when conditions change."],
    decisionBoundary: "This fallback is generated from the deterministic evidence chain. A named safety officer must approve any permit, evacuation, or plant-control action.",
    sources: guidance,
    disclaimer: SAFETY_DISCLAIMER,
  };
}

export class DeepSeekSafetyBriefService {
  private activeRequests = 0;

  constructor(private readonly config: DeepSeekConfig, private readonly fetcher: Fetcher = fetch) {}

  status() {
    return this.config.deepSeekApiKey ? "configured" : "not_configured";
  }

  async generate(snapshot: SafetySnapshot): Promise<SafetyBrief> {
    if (!this.config.deepSeekApiKey) return fallbackBrief(snapshot, "not_configured");
    if (this.activeRequests >= 2) return fallbackBrief(snapshot, "deterministic_fallback");

    const evidence = evidenceFor(snapshot);
    const fallbackSources = searchGuidance(`${snapshot.permit.type.replaceAll("_", " ")} gas ventilation`, 2);
    const allowedSources = GUIDANCE_SOURCES.map((source) => ({
      id: source.id,
      title: source.title,
      scope: source.scope,
      summary: source.summary,
      url: source.url,
    }));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.deepSeekTimeoutMs);
    this.activeRequests += 1;

    try {
      const response = await this.fetcher(`${this.config.deepSeekBaseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.config.deepSeekApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.config.deepSeekModel,
          stream: false,
          thinking: { type: "disabled" },
          temperature: 0.1,
          max_tokens: 360,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: "You are PROOFSAFE's read-only industrial safety explanation assistant. Return valid json only, with summary, immediateFocus, decisionBoundary, and citedSourceIds. Use only the supplied evidence and source list. Never claim legal compliance, never invent a source, never recommend autonomous plant control, and state that a named safety officer must approve action.",
            },
            {
              role: "user",
              content: JSON.stringify({
                task: "Create one concise, evidence-grounded AI safety brief as json.",
                evidence: {
                  snapshot: evidence.promptSnapshot,
                  deterministicSafetyCase: {
                    riskScore: evidence.safetyCase.riskScore,
                    state: evidence.safetyCase.state,
                    confidence: evidence.safetyCase.confidence,
                    factors: evidence.safetyCase.factors.map((factor) => ({
                      id: factor.id,
                      context: FACTOR_CONTEXT[factor.id] ?? "deterministic risk factor",
                      points: factor.points,
                    })),
                  },
                  singleSensorBaseline: { triggered: evidence.baseline.triggered },
                  counterfactualActions: evidence.recommendedActions,
                },
                allowedSources,
                requiredJsonShape: {
                  summary: "string under 560 characters",
                  immediateFocus: ["one to three evidence-backed focus items"],
                  decisionBoundary: "one sentence about human approval and deterministic engine",
                  citedSourceIds: ["only ids from allowedSources"],
                },
              }),
            },
          ],
        }),
      });

      if (!response.ok) return fallbackBrief(snapshot, "deterministic_fallback");
      const body: unknown = await response.json();
      const content = (body as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) return fallbackBrief(snapshot, "deterministic_fallback");

      const parsed = modelBriefSchema.parse(JSON.parse(content));
      return {
        mode: "deepseek",
        model: this.config.deepSeekModel,
        generatedAt: new Date().toISOString(),
        summary: parsed.summary,
        immediateFocus: parsed.immediateFocus,
        decisionBoundary: parsed.decisionBoundary,
        sources: sourceList(parsed.citedSourceIds, fallbackSources),
        disclaimer: SAFETY_DISCLAIMER,
      };
    } catch {
      return fallbackBrief(snapshot, "deterministic_fallback");
    } finally {
      clearTimeout(timeout);
      this.activeRequests -= 1;
    }
  }
}
