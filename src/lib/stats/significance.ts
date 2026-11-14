/**
 * Minimal, dependency-free descriptive and inferential statistics for the
 * analytics module. Kept honest about their limits: the CI and p-value here
 * use a normal approximation rather than an exact t-distribution, which is
 * a reasonable, clearly-documented simplification for this platform's scope
 * — it is NOT a substitute for a full stats package on small samples, and
 * callers should treat results as exploratory (the analytics UI must say so).
 */

export interface DescriptiveStats {
  n: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  ci95: [number, number] | null;
}

export function describe(values: number[]): DescriptiveStats | null {
  if (values.length === 0) return null;
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const standardError = stdDev / Math.sqrt(n);
  // z=1.96 normal approximation of the 95% CI — see module doc comment.
  const ci95: [number, number] | null = n > 1 ? [Number((mean - 1.96 * standardError).toFixed(3)), Number((mean + 1.96 * standardError).toFixed(3))] : null;

  return {
    n,
    mean: Number(mean.toFixed(3)),
    stdDev: Number(stdDev.toFixed(3)),
    min: Math.min(...values),
    max: Math.max(...values),
    ci95,
  };
}

/** Cohen's d for two independent samples (pooled standard deviation). */
export function cohensD(a: number[], b: number[]): number | null {
  if (a.length < 2 || b.length < 2) return null;
  const meanA = a.reduce((s, v) => s + v, 0) / a.length;
  const meanB = b.reduce((s, v) => s + v, 0) / b.length;
  const varA = a.reduce((s, v) => s + (v - meanA) ** 2, 0) / (a.length - 1);
  const varB = b.reduce((s, v) => s + (v - meanB) ** 2, 0) / (b.length - 1);
  const pooledSd = Math.sqrt(((a.length - 1) * varA + (b.length - 1) * varB) / (a.length + b.length - 2));
  if (pooledSd === 0) return null;
  return Number(((meanA - meanB) / pooledSd).toFixed(3));
}

/**
 * Welch's t-test (unequal variances, independent samples) — the safer
 * default for comparing two experimental groups of possibly different sizes
 * without assuming equal variance. Returns a normal-approximated two-tailed
 * p-value (see module doc comment); callers should require a minimum sample
 * size (e.g. n>=5 per group) before treating this as meaningful, and the UI
 * must label results "exploratory."
 */
export function welchTTest(a: number[], b: number[]): { t: number; approxPValue: number; df: number } | null {
  if (a.length < 2 || b.length < 2) return null;
  const meanA = a.reduce((s, v) => s + v, 0) / a.length;
  const meanB = b.reduce((s, v) => s + v, 0) / b.length;
  const varA = a.reduce((s, v) => s + (v - meanA) ** 2, 0) / (a.length - 1);
  const varB = b.reduce((s, v) => s + (v - meanB) ** 2, 0) / (b.length - 1);
  const seA = varA / a.length;
  const seB = varB / b.length;
  const se = Math.sqrt(seA + seB);
  if (se === 0) return null;

  const t = (meanA - meanB) / se;
  const df = (seA + seB) ** 2 / (seA ** 2 / (a.length - 1) + seB ** 2 / (b.length - 1));
  const approxPValue = Number((2 * (1 - normalCdf(Math.abs(t)))).toFixed(4));

  return { t: Number(t.toFixed(3)), approxPValue, df: Number(df.toFixed(1)) };
}

/** Standard normal CDF via Abramowitz & Stegun 7.1.26 approximation. */
function normalCdf(z: number): number {
  const b1 = 0.319381530;
  const b2 = -0.356563782;
  const b3 = 1.781477937;
  const b4 = -1.821255978;
  const b5 = 1.330274429;
  const p = 0.2316419;
  const c = 0.39894228;

  if (z >= 0) {
    const t = 1 / (1 + p * z);
    return 1 - c * Math.exp((-z * z) / 2) * t * (t * (t * (t * (t * b5 + b4) + b3) + b2) + b1);
  }
  return 1 - normalCdf(-z);
}
