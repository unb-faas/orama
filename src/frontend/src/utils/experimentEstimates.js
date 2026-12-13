export const parseConcurrencesList = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  }
  if (typeof raw === 'object' && Array.isArray(raw.list)) {
    return raw.list.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
  }
  return [];
};

const resolveRegionCosts = (providerCosts, preferredRegion) => {
  if (!providerCosts || typeof providerCosts !== 'object') return null;
  if (preferredRegion && providerCosts[preferredRegion]) {
    return { region: preferredRegion, costs: providerCosts[preferredRegion] };
  }
  const entries = Object.entries(providerCosts);
  if (!entries.length) return null;
  return { region: entries[0][0], costs: entries[0][1] };
};

export const computeItemEstimate = (
  item,
  experimentDefaults = {},
  experimentReprovision = false,
  assumedDurationMs = 1000
) => {
  const defOv = experimentDefaults || {};
  const itemOv = item.overrides || {};

  // Concurrences: item override -> experiment default override -> benchmark default
  let concurrencesList = parseConcurrencesList(itemOv.concurrences);
  if (concurrencesList.length === 0) {
    concurrencesList = parseConcurrencesList(defOv.concurrences);
  }
  if (concurrencesList.length === 0) {
    concurrencesList = parseConcurrencesList(
      item.benchmark_concurrences || item.defaults?.concurrences || item.concurrences
    );
  }

  // Repetitions: item override -> experiment default override -> benchmark default
  const rawReps =
    itemOv.repetitions !== undefined && itemOv.repetitions !== ''
      ? itemOv.repetitions
      : defOv.repetitions !== undefined && defOv.repetitions !== ''
      ? defOv.repetitions
      : item.benchmark_repetitions ?? item.defaults?.repetitions ?? item.repetitions ?? 1;
  const repetitions = Math.max(0, Number(rawReps) || 0);

  // Warm up: item override -> experiment default override -> benchmark default
  const rawWarmUp =
    itemOv.warm_up !== undefined && itemOv.warm_up !== ''
      ? itemOv.warm_up
      : defOv.warm_up !== undefined && defOv.warm_up !== ''
      ? defOv.warm_up
      : item.benchmark_warm_up ?? item.defaults?.warm_up ?? item.warm_up ?? 0;
  const warmUp = Number(rawWarmUp) === 1;

  // Reprovision between repetitions
  const reprovisionBetweenReps =
    itemOv.reprovision_between_repetitions !== undefined && itemOv.reprovision_between_repetitions !== ''
      ? Number(itemOv.reprovision_between_repetitions) === 1
      : Boolean(Number(experimentReprovision));

  const sumConcurrences = concurrencesList.reduce((acc, c) => acc + c, 0);
  const benchmarkRequests = repetitions * sumConcurrences;
  const warmupRequests = warmUp ? (reprovisionBetweenReps ? repetitions : 1) : 0;
  const totalRequests = benchmarkRequests + warmupRequests;

  const ucParams = item.usecase_parameters || {};
  const bmParams = item.benchmark_parameters || item.defaults?.parameters || {};
  const preferredRegion = ucParams.region || bmParams.region || null;
  const regionInfo = resolveRegionCosts(item.provider_costs, preferredRegion);

  let costBreakdown = null;
  if (regionInfo && regionInfo.costs) {
    const c = regionInfo.costs;
    const memMb = Number(ucParams.memory || ucParams.memorySize || bmParams.memory || 512) || 512;
    const cpu = Number(ucParams.cpu || ucParams.vcpu || 1) || 1;
    const durationSec = Math.max(0, Number(assumedDurationMs) || 0) / 1000;

    const hitCost = totalRequests * (Number(c.hit) || 0);
    const memoryCost = totalRequests * (Number(c.gb_s) || 0) * (memMb / 1024) * durationSec;
    const cpuCost = totalRequests * durationSec * (Number(c.vcpu_s) || 0) * cpu;

    costBreakdown = {
      region: regionInfo.region,
      memMb,
      hitCost,
      memoryCost,
      cpuCost,
      totalCost: hitCost + memoryCost + cpuCost
    };
  }

  return {
    repetitions,
    concurrencesList,
    warmUp,
    reprovisionBetweenReps,
    benchmarkRequests,
    warmupRequests,
    totalRequests,
    costBreakdown
  };
};

export const computeExperimentEstimate = (
  items = [],
  experimentDefaults = {},
  experimentReprovision = false,
  assumedDurationMs = 1000
) => {
  let totalRequests = 0;
  let benchmarkRequests = 0;
  let warmupRequests = 0;
  let totalCost = 0;
  let hasCostEstimate = false;

  const itemEstimates = items.map((item) => {
    const est = computeItemEstimate(item, experimentDefaults, experimentReprovision, assumedDurationMs);
    totalRequests += est.totalRequests;
    benchmarkRequests += est.benchmarkRequests;
    warmupRequests += est.warmupRequests;
    if (est.costBreakdown) {
      hasCostEstimate = true;
      totalCost += est.costBreakdown.totalCost;
    }
    return est;
  });

  return {
    totalRequests,
    benchmarkRequests,
    warmupRequests,
    totalCost,
    hasCostEstimate,
    itemEstimates
  };
};

export const formatUsd = (val) => {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  const num = Number(val);
  if (num > 0 && num < 0.0001) return `$${num.toFixed(6)}`;
  return `$${num.toFixed(4)}`;
};
