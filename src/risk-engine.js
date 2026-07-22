const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));

function assertNumber(value, field) {
  if (!Number.isFinite(value)) throw new TypeError(`${field} must be a finite number`);
}

export function validateSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") throw new TypeError("snapshot must be an object");
  if (!snapshot.permit || !snapshot.equipment || !Array.isArray(snapshot.sensors)) {
    throw new TypeError("snapshot requires permit, equipment, and sensors");
  }
  if (snapshot.sensors.length === 0) throw new TypeError("snapshot requires at least one sensor");

  snapshot.sensors.forEach((sensor, index) => {
    assertNumber(sensor.value, `sensors[${index}].value`);
    assertNumber(sensor.alarm, `sensors[${index}].alarm`);
    assertNumber(sensor.warning, `sensors[${index}].warning`);
    assertNumber(sensor.freshnessSeconds, `sensors[${index}].freshnessSeconds`);
    if (sensor.alarm <= 0) throw new RangeError(`sensors[${index}].alarm must be positive`);
  });
  return snapshot;
}

function sensorTrust(sensor) {
  const freshness = sensor.freshnessSeconds <= 30
    ? 1
    : sensor.freshnessSeconds <= 120
      ? 0.72
      : 0.3;
  const calibration = sensor.calibrated ? 1 : 0.55;
  return clamp(freshness * calibration * (sensor.quality ?? 1), 0, 1);
}

function anomalyScore(sensor) {
  const standardDeviation = Math.max(sensor.baselineStdDev ?? 1, 0.1);
  const zScore = Math.max(0, (sensor.value - (sensor.baselineMean ?? sensor.value)) / standardDeviation);
  const trend = Math.max(0, sensor.trendPerMinute ?? 0);
  return clamp(Math.round((zScore * 18) + (trend * 30)));
}

function addFactor(factors, condition, factor) {
  if (condition) factors.push(factor);
}

// ponytail: this transparent weighted model is the prototype ceiling; replace
// coefficients with site-calibrated values after expert-labelled plant data exists.
export function evaluateRisk(snapshot) {
  validateSnapshot(snapshot);

  const factors = [];
  const activePermit = snapshot.permit.status === "active";
  const gasSensor = snapshot.sensors.reduce((highest, sensor) => (
    sensor.value / sensor.alarm > highest.value / highest.alarm ? sensor : highest
  ));
  const gasRatio = gasSensor.value / gasSensor.alarm;
  const anomaly = anomalyScore(gasSensor);
  const rising = (gasSensor.trendPerMinute ?? 0) >= 0.35;
  const trustScores = snapshot.sensors.map(sensorTrust);
  const trust = trustScores.reduce((total, score) => total + score, 0) / trustScores.length;
  const hotWork = activePermit && snapshot.permit.type === "hot_work";
  const confinedSpace = activePermit && snapshot.permit.type === "confined_space";
  const occupiedZone = activePermit || snapshot.workerCount > 0;
  const ventilationUnavailable = occupiedZone && snapshot.equipment.ventilation !== "online";

  addFactor(factors, occupiedZone && anomaly >= 45, {
    id: "anomalous-trend",
    label: "Abnormal gas trajectory",
    detail: `${gasSensor.label} is ${Math.round(gasRatio * 100)}% of alarm and rising ${gasSensor.trendPerMinute.toFixed(2)} ppm/min`,
    points: 10,
    source: gasSensor.id,
  });
  addFactor(factors, occupiedZone && gasSensor.value >= gasSensor.warning, {
    id: "warning-band",
    label: "Gas entered warning band",
    detail: `${gasSensor.value.toFixed(1)} ppm exceeds the ${gasSensor.warning.toFixed(1)} ppm warning level`,
    points: 12,
    source: gasSensor.id,
  });
  addFactor(factors, occupiedZone && rising, {
    id: "rising-rate",
    label: "Rate of change is unsafe",
    detail: "The trend is accelerating even though the hard alarm may remain clear",
    points: 8,
    source: gasSensor.id,
  });
  addFactor(factors, activePermit && snapshot.permit.gasTestAgeMinutes > 30, {
    id: "stale-gas-test",
    label: "Permit evidence expired",
    detail: `The required gas test is ${snapshot.permit.gasTestAgeMinutes} minutes old`,
    points: 10,
    source: snapshot.permit.id,
  });
  addFactor(factors, ventilationUnavailable, {
    id: "ventilation-unavailable",
    label: "Ventilation unavailable",
    detail: `Ventilation is ${snapshot.equipment.ventilation.replaceAll("_", " ")}`,
    points: 14,
    source: snapshot.equipment.id,
  });
  addFactor(factors, hotWork && (gasRatio >= 0.4 || anomaly >= 25), {
    id: "hot-work-gas",
    label: "Hot work overlaps gas drift",
    detail: "Ignition work remains authorised while combustible-gas evidence is weakening",
    points: 20,
    source: snapshot.permit.id,
  });
  addFactor(factors, confinedSpace && (gasRatio >= 0.45 || anomaly >= 35), {
    id: "confined-space-gas",
    label: "Confined entry overlaps gas drift",
    detail: "The active confined-space permit has reduced atmospheric margin",
    points: 18,
    source: snapshot.permit.id,
  });
  addFactor(factors, ventilationUnavailable && rising, {
    id: "ventilation-trend-coupling",
    label: "Failed control amplifies gas rise",
    detail: "The gas trajectory worsened after a preventive control became unavailable",
    points: 12,
    source: snapshot.equipment.id,
  });
  addFactor(factors, activePermit && trust < 0.6, {
    id: "untrusted-evidence",
    label: "Safety evidence cannot be trusted",
    detail: "A stale, uncalibrated, or low-quality sensor is supporting this permit",
    points: 14,
    source: "sensor-trust",
  });
  addFactor(factors, activePermit && snapshot.shiftChangeMinutes <= 15, {
    id: "shift-handover",
    label: "Shift handover in progress",
    detail: `${snapshot.shiftChangeMinutes} minutes remain in the handover window`,
    points: 4,
    source: "shift-log",
  });

  if (activePermit && snapshot.workerCount > 0 && factors.length >= 2) {
    factors.push({
      id: "exposed-workers",
      label: "Workers are inside the affected zone",
      detail: `${snapshot.workerCount} workers are linked to the active permit`,
      points: 4,
      source: "worker-location",
    });
  }
  if (activePermit && factors.length >= 5) {
    factors.push({
      id: "compound-coupling",
      label: "Independent weak signals have coupled",
      detail: "The combined condition is more severe than any single input",
      points: 8,
      source: "risk-graph",
    });
  }

  const riskScore = clamp(factors.reduce((total, factor) => total + factor.points, 0));
  const state = riskScore >= 90
    ? "emergency"
    : riskScore >= 65
      ? "critical"
      : riskScore >= 45
        ? "warning"
        : riskScore >= 25
          ? "advisory"
          : "safe";

  return {
    riskScore,
    state,
    confidence: Math.round(trust * 100),
    anomalyScore: anomaly,
    factors: factors.sort((a, b) => b.points - a.points),
    singleSensorTriggered: detectSingleSensor(snapshot).triggered,
  };
}

export function detectSingleSensor(snapshot) {
  validateSnapshot(snapshot);
  const breached = snapshot.sensors.find((sensor) => sensor.value >= sensor.alarm);
  return {
    triggered: Boolean(breached),
    reason: breached ? `${breached.label} crossed ${breached.alarm} ppm` : "All sensors remain below hard alarm thresholds",
  };
}

export const ACTIONS = [
  {
    id: "pause-permit",
    label: "Pause hot work",
    detail: "Suspend ignition work while the atmosphere and ventilation controls are revalidated.",
    cost: 2,
  },
  {
    id: "restore-ventilation",
    label: "Restore ventilation",
    detail: "Return the failed preventive control to service before work resumes.",
    cost: 3,
  },
  {
    id: "repeat-gas-test",
    label: "Repeat gas test",
    detail: "Replace expired permit evidence with a fresh, witnessed measurement.",
    cost: 1,
  },
  {
    id: "clear-zone",
    label: "Clear affected zone",
    detail: "Move linked workers to the muster point while the condition is investigated.",
    cost: 4,
  },
];

function cloneSnapshot(snapshot) {
  return {
    ...snapshot,
    permit: { ...snapshot.permit },
    equipment: { ...snapshot.equipment },
    sensors: snapshot.sensors.map((sensor) => ({ ...sensor })),
  };
}

export function applyAction(snapshot, actionId) {
  const next = cloneSnapshot(snapshot);
  switch (actionId) {
    case "pause-permit":
      next.permit.status = "paused";
      break;
    case "restore-ventilation":
      next.equipment.ventilation = "online";
      break;
    case "repeat-gas-test":
      next.permit.gasTestAgeMinutes = 0;
      break;
    case "clear-zone":
      next.workerCount = 0;
      break;
    default:
      throw new RangeError(`Unknown action: ${actionId}`);
  }
  return next;
}

export function evaluateActions(snapshot) {
  const current = evaluateRisk(snapshot);
  return ACTIONS.map((action) => {
    const projected = evaluateRisk(applyAction(snapshot, action.id));
    return {
      ...action,
      residualRisk: projected.riskScore,
      resultingState: projected.state,
      reduction: current.riskScore - projected.riskScore,
    };
  }).sort((a, b) => (b.reduction - a.reduction) || (a.cost - b.cost));
}

export function makeSnapshot(overrides = {}) {
  const base = {
    minute: 0,
    time: "14:20",
    label: "Permit verified",
    permit: {
      id: "PTW-2417",
      type: "hot_work",
      status: "active",
      zone: "B-04",
      gasTestAgeMinutes: 8,
      owner: "Shift safety desk",
    },
    equipment: {
      id: "VENT-B04",
      ventilation: "online",
    },
    sensors: [{
      id: "CH4-B04-02",
      label: "CH4-B04-02",
      value: 7,
      warning: 15,
      alarm: 25,
      trendPerMinute: 0.05,
      baselineMean: 8,
      baselineStdDev: 2,
      freshnessSeconds: 12,
      calibrated: true,
      quality: 0.98,
    }],
    shiftChangeMinutes: 50,
    workerCount: 6,
  };

  return {
    ...base,
    ...overrides,
    permit: { ...base.permit, ...(overrides.permit ?? {}) },
    equipment: { ...base.equipment, ...(overrides.equipment ?? {}) },
    sensors: overrides.sensors ?? base.sensors.map((sensor) => ({ ...sensor })),
  };
}

export const REPLAY_FRAMES = [
  makeSnapshot(),
  makeSnapshot({
    minute: 5,
    time: "14:25",
    label: "Weak gas drift",
    permit: { gasTestAgeMinutes: 16 },
    sensors: [{ ...makeSnapshot().sensors[0], value: 10.2, trendPerMinute: 0.28, freshnessSeconds: 18 }],
    shiftChangeMinutes: 35,
  }),
  makeSnapshot({
    minute: 10,
    time: "14:30",
    label: "Controls diverge",
    permit: { gasTestAgeMinutes: 32 },
    equipment: { ventilation: "maintenance_override" },
    sensors: [{ ...makeSnapshot().sensors[0], value: 12.8, trendPerMinute: 0.62, freshnessSeconds: 22 }],
    shiftChangeMinutes: 12,
  }),
  makeSnapshot({
    minute: 15,
    time: "14:35",
    label: "Risk accelerates",
    permit: { gasTestAgeMinutes: 37 },
    equipment: { ventilation: "maintenance_override" },
    sensors: [{ ...makeSnapshot().sensors[0], value: 17.4, trendPerMinute: 0.91, freshnessSeconds: 25 }],
    shiftChangeMinutes: 7,
  }),
  makeSnapshot({
    minute: 20,
    time: "14:40",
    label: "Hard alarm arrives",
    permit: { gasTestAgeMinutes: 42 },
    equipment: { ventilation: "maintenance_override" },
    sensors: [{ ...makeSnapshot().sensors[0], value: 26, trendPerMinute: 1.08, freshnessSeconds: 18 }],
    shiftChangeMinutes: 2,
  }),
];

export function evaluateReplay(frames = REPLAY_FRAMES) {
  const engineFrame = frames.find((frame) => evaluateRisk(frame).riskScore >= 65);
  const baselineFrame = frames.find((frame) => detectSingleSensor(frame).triggered);
  return {
    engineMinute: engineFrame?.minute ?? null,
    baselineMinute: baselineFrame?.minute ?? null,
    leadTimeMinutes: engineFrame && baselineFrame ? baselineFrame.minute - engineFrame.minute : null,
  };
}

const benchmarkSensor = (value, trend = 0.05, freshnessSeconds = 12, quality = 0.98) => ({
  ...makeSnapshot().sensors[0], value, trendPerMinute: trend, freshnessSeconds, quality,
});

export const BENCHMARK_CASES = [
  { id: "normal", label: "Normal permit", hazard: false, snapshot: makeSnapshot() },
  { id: "drift", label: "Harmless drift", hazard: false, snapshot: makeSnapshot({ sensors: [benchmarkSensor(9.2, 0.18)] }) },
  { id: "compound", label: "Gas + hot work + failed ventilation", hazard: true, snapshot: REPLAY_FRAMES[2] },
  { id: "alarm", label: "Hard gas alarm", hazard: true, snapshot: REPLAY_FRAMES[4] },
  { id: "stale-only", label: "Expired test, stable atmosphere", hazard: false, snapshot: makeSnapshot({ permit: { gasTestAgeMinutes: 44 } }) },
  { id: "offline-idle", label: "Ventilation offline, no active work", hazard: false, snapshot: makeSnapshot({ permit: { status: "closed" }, equipment: { ventilation: "offline" } }) },
  { id: "uncertain", label: "Untrusted sensor evidence", hazard: true, snapshot: makeSnapshot({ sensors: [benchmarkSensor(11.25, 0.4, 310, 0.65)] }) },
  { id: "handover", label: "Hot work during handover", hazard: true, snapshot: makeSnapshot({ permit: { gasTestAgeMinutes: 35 }, sensors: [benchmarkSensor(18.75, 0.5)], shiftChangeMinutes: 8 }) },
  { id: "confined", label: "Confined entry at alarm", hazard: true, snapshot: makeSnapshot({ permit: { type: "confined_space", gasTestAgeMinutes: 25 }, equipment: { ventilation: "offline" }, sensors: [benchmarkSensor(26, 0.5)], workerCount: 3 }) },
  { id: "paused", label: "Work paused after intervention", hazard: false, snapshot: makeSnapshot({ permit: { status: "paused", gasTestAgeMinutes: 38 }, equipment: { ventilation: "offline" }, sensors: [benchmarkSensor(12.5, 0.6)] }) },
];

export function runBenchmark(cases = BENCHMARK_CASES) {
  const rows = cases.map((testCase) => ({
    ...testCase,
    engineDetected: evaluateRisk(testCase.snapshot).riskScore >= 65,
    baselineDetected: detectSingleSensor(testCase.snapshot).triggered,
  }));
  const hazards = rows.filter((row) => row.hazard);
  const engineTruePositives = hazards.filter((row) => row.engineDetected).length;
  const baselineTruePositives = hazards.filter((row) => row.baselineDetected).length;
  const engineFalsePositives = rows.filter((row) => !row.hazard && row.engineDetected).length;
  const baselineFalsePositives = rows.filter((row) => !row.hazard && row.baselineDetected).length;
  const percentage = (part, total) => Math.round((part / Math.max(total, 1)) * 100);

  return {
    rows,
    sampleSize: rows.length,
    hazardCount: hazards.length,
    engineRecall: percentage(engineTruePositives, hazards.length),
    baselineRecall: percentage(baselineTruePositives, hazards.length),
    engineFalseNegativeRate: 100 - percentage(engineTruePositives, hazards.length),
    baselineFalseNegativeRate: 100 - percentage(baselineTruePositives, hazards.length),
    engineFalsePositives,
    baselineFalsePositives,
  };
}
