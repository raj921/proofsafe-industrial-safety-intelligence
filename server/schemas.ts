import { z } from "zod";

const identifier = z.string().trim().min(1).max(96);

const sensorSchema = z.object({
  id: identifier,
  label: z.string().trim().min(1).max(96),
  value: z.number().finite().min(0).max(100000),
  warning: z.number().finite().positive().max(100000),
  alarm: z.number().finite().positive().max(100000),
  trendPerMinute: z.number().finite().min(-100000).max(100000),
  baselineMean: z.number().finite().min(-100000).max(100000),
  baselineStdDev: z.number().finite().positive().max(100000),
  freshnessSeconds: z.number().finite().min(0).max(86400),
  calibrated: z.boolean(),
  quality: z.number().finite().min(0).max(1),
}).superRefine((sensor, context) => {
  if (sensor.warning >= sensor.alarm) {
    context.addIssue({ code: "custom", path: ["warning"], message: "warning must be below alarm" });
  }
});

const permitSchema = z.object({
  id: identifier,
  type: z.enum(["hot_work", "confined_space", "general_work"]),
  status: z.enum(["active", "paused", "closed"]),
  zone: identifier,
  gasTestAgeMinutes: z.number().finite().min(0).max(10080),
  owner: z.string().trim().min(1).max(120),
});

export const snapshotSchema = z.object({
  minute: z.number().finite().min(0).max(1440),
  time: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(120),
  permit: permitSchema,
  equipment: z.object({
    id: identifier,
    ventilation: z.enum(["online", "maintenance_override", "offline"]),
  }),
  sensors: z.array(sensorSchema).min(1).max(12),
  shiftChangeMinutes: z.number().finite().min(0).max(1440),
  workerCount: z.number().int().min(0).max(200),
});

export const actionIdSchema = z.enum([
  "pause-permit",
  "restore-ventilation",
  "repeat-gas-test",
  "clear-zone",
]);

export const evaluationRequestSchema = z.object({ snapshot: snapshotSchema });

export const aiSafetyBriefRequestSchema = z.object({ snapshot: snapshotSchema });

export const decisionRequestSchema = z.object({
  snapshot: snapshotSchema,
  actionId: actionIdSchema,
  actor: z.string().trim().min(2).max(80).default("Safety officer"),
});

export const decisionQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const guidanceQuerySchema = z.object({
  q: z.string().trim().min(1).max(160).default("permit gas ventilation"),
  limit: z.coerce.number().int().min(1).max(5).default(3),
});

export type SafetySnapshot = z.infer<typeof snapshotSchema>;
export type SafetyActionId = z.infer<typeof actionIdSchema>;
export type DecisionRequest = z.infer<typeof decisionRequestSchema>;
