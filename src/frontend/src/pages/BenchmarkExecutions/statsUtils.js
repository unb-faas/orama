// Statistical utilities for benchmark execution analytics (mean, median, SD, 95% CI, percentiles, One-Way ANOVA)

const T_CRITICAL_95 = {
  1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
  6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
  11: 2.201, 12: 2.179, 13: 2.160, 14: 2.145, 15: 2.131,
  16: 2.120, 17: 2.110, 18: 2.101, 19: 2.093, 20: 2.086,
  21: 2.080, 22: 2.074, 23: 2.069, 24: 2.064, 25: 2.060,
  26: 2.056, 27: 2.052, 28: 2.048, 29: 2.045, 30: 2.042
};

function getTCritical95(df) {
  if (df <= 0) return 1.96;
  if (df <= 30) return T_CRITICAL_95[df];
  if (df <= 40) return 2.021;
  if (df <= 60) return 2.000;
  if (df <= 120) return 1.980;
  return 1.96;
}

export function percentile(sortedValues, p) {
  if (!sortedValues.length) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const idx = (p / 100) * (sortedValues.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sortedValues[lower];
  const weight = idx - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function computeGroupStats(values) {
  const n = values.length;
  if (n === 0) {
    return {
      count: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      se: 0,
      ci95: 0,
      ciLower: 0,
      ciUpper: 0,
      sdLower: 0,
      sdUpper: 0,
      min: 0,
      max: 0,
      p90: 0,
      p95: 0,
      p99: 0
    };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = percentile(sorted, 50);

  let variance = 0;
  if (n > 1) {
    const sqSum = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0);
    variance = sqSum / (n - 1);
  }
  const stdDev = Math.sqrt(variance);
  const se = stdDev / Math.sqrt(n);
  const tCrit = getTCritical95(n - 1);
  const ci95 = n > 1 ? tCrit * se : 0;

  return {
    count: n,
    mean,
    median,
    stdDev,
    se,
    ci95,
    ciLower: Math.max(0, mean - ci95),
    ciUpper: mean + ci95,
    sdLower: Math.max(0, mean - stdDev),
    sdUpper: mean + stdDev,
    min: sorted[0],
    max: sorted[n - 1],
    p90: percentile(sorted, 90),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99)
  };
}

// Lanczos approximation for ln(Gamma(z))
function logGamma(z) {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const z1 = z - 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i += 1) {
    x += c[i] / (z1 + i);
  }
  const t = z1 + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z1 + 0.5) * Math.log(t) - t + Math.log(x);
}

// Continued fraction for regularized incomplete beta I_x(a, b)
function betacf(a, b, x) {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regularizedIncompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function fDistributionPValue(fStat, df1, df2) {
  if (fStat <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = (df1 * fStat) / (df1 * fStat + df2);
  const cdf = regularizedIncompleteBeta(df1 / 2, df2 / 2, x);
  return Math.max(0, Math.min(1, 1 - cdf));
}

export function computeOneWayAnova(groupsMap) {
  const entries = Object.entries(groupsMap).filter(([, vals]) => vals.length > 0);
  const k = entries.length;
  const totalN = entries.reduce((acc, [, vals]) => acc + vals.length, 0);

  if (k < 2 || totalN <= k) {
    return {
      valid: false,
      reason: k < 2 ? 'At least 2 non-empty groups are required for ANOVA.' : 'Insufficient total samples for ANOVA.',
      k,
      totalN
    };
  }

  const grandMean =
    entries.reduce((acc, [, vals]) => acc + vals.reduce((s, v) => s + v, 0), 0) / totalN;

  let ssBetween = 0;
  let ssWithin = 0;

  entries.forEach(([, vals]) => {
    const n = vals.length;
    const groupMean = vals.reduce((s, v) => s + v, 0) / n;
    ssBetween += n * (groupMean - grandMean) ** 2;
    ssWithin += vals.reduce((s, v) => s + (v - groupMean) ** 2, 0);
  });

  const dfBetween = k - 1;
  const dfWithin = totalN - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const ssTotal = ssBetween + ssWithin;
  const fStatistic = msWithin > 0 ? msBetween / msWithin : 0;
  const pValue = msWithin > 0 ? fDistributionPValue(fStatistic, dfBetween, dfWithin) : 1;
  const etaSquared = ssTotal > 0 ? ssBetween / ssTotal : 0;

  return {
    valid: true,
    k,
    totalN,
    grandMean,
    ssBetween,
    ssWithin,
    ssTotal,
    dfBetween,
    dfWithin,
    dfTotal: totalN - 1,
    msBetween,
    msWithin,
    fStatistic,
    pValue,
    etaSquared,
    significant: pValue < 0.05
  };
}

export function extractGroupedAnalytics(execution, groupBy = 'concurrence') {
  const raw = execution?.results?.raw;
  if (!raw || typeof raw !== 'object') {
    return {
      groups: [],
      groupStats: {},
      rawLatencies: {},
      failuresByGroup: {},
      responseCodes: {},
      anova: { valid: false, reason: 'No raw execution data available.' }
    };
  }

  const rawLatencies = {};
  const failuresByGroup = {};
  const responseCodes = {};

  Object.keys(raw).forEach((repKey) => {
    const repObj = raw[repKey];
    if (!repObj || typeof repObj !== 'object') return;
    Object.keys(repObj).forEach((concKey) => {
      const concObj = repObj[concKey];
      if (!concObj || typeof concObj !== 'object') return;
      const groupKey = groupBy === 'repetition' ? String(repKey) : String(concKey);

      if (!rawLatencies[groupKey]) rawLatencies[groupKey] = [];
      if (!failuresByGroup[groupKey]) {
        failuresByGroup[groupKey] = { total: 0, success: 0, failed: 0 };
      }

      const rows = Array.isArray(concObj) ? concObj : Object.values(concObj);
      rows.forEach((row) => {
        if (!row || typeof row !== 'object') return;
        const isSuccess = String(row.success) === 'true';
        const code = row.responseCode || 'Unknown';
        failuresByGroup[groupKey].total += 1;
        responseCodes[code] = (responseCodes[code] || 0) + 1;

        if (isSuccess) {
          failuresByGroup[groupKey].success += 1;
          const elapsed = parseFloat(row.elapsed ?? row.Latency);
          if (!Number.isNaN(elapsed)) {
            rawLatencies[groupKey].push(elapsed);
          }
        } else {
          failuresByGroup[groupKey].failed += 1;
        }
      });
    });
  });

  const groups = Object.keys(failuresByGroup).sort((a, b) => Number(a) - Number(b));
  const groupStats = {};
  groups.forEach((g) => {
    groupStats[g] = computeGroupStats(rawLatencies[g] || []);
  });

  const anova = computeOneWayAnova(rawLatencies);

  return {
    groups,
    groupStats,
    rawLatencies,
    failuresByGroup,
    responseCodes,
    anova
  };
}

export function computeExecutionOverview(execution) {
  const raw = execution?.results?.raw;
  const allLatencies = [];
  let totalRequests = 0;
  let successCount = 0;
  let failureCount = 0;
  const concurrencesSet = new Set();
  let repetitionsCount = 0;

  if (raw && typeof raw === 'object') {
    const repKeys = Object.keys(raw);
    repetitionsCount = repKeys.length;
    repKeys.forEach((repKey) => {
      const repObj = raw[repKey];
      if (!repObj || typeof repObj !== 'object') return;
      Object.keys(repObj).forEach((concKey) => {
        concurrencesSet.add(concKey);
        const concObj = repObj[concKey];
        if (!concObj || typeof concObj !== 'object') return;
        const rows = Array.isArray(concObj) ? concObj : Object.values(concObj);
        rows.forEach((row) => {
          if (!row || typeof row !== 'object') return;
          totalRequests += 1;
          if (String(row.success) === 'true') {
            successCount += 1;
            const elapsed = parseFloat(row.elapsed ?? row.Latency);
            if (!Number.isNaN(elapsed)) {
              allLatencies.push(elapsed);
            }
          } else {
            failureCount += 1;
          }
        });
      });
    });
  }

  const stats = computeGroupStats(allLatencies);
  const concurrences = Array.from(concurrencesSet).sort((a, b) => Number(a) - Number(b));
  const warmupMs =
    execution?.results?.warm_up_raw?.[0]?.elapsed ??
    execution?.results?.warm_up_raw?.[0]?.Latency ??
    null;

  let durationSec = null;
  if (execution?.started_at && execution?.finished_at) {
    const diff = new Date(execution.finished_at).getTime() - new Date(execution.started_at).getTime();
    if (!Number.isNaN(diff) && diff >= 0) {
      durationSec = diff / 1000;
    }
  }

  return {
    ...stats,
    totalRequests,
    successCount,
    failureCount,
    successRate: totalRequests > 0 ? (successCount / totalRequests) * 100 : 0,
    repetitionsCount,
    concurrences,
    warmupMs: warmupMs !== null ? parseFloat(warmupMs) : null,
    durationSec
  };
}
