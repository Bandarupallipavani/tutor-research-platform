/**
 * Inter-rater agreement statistics for 1-5 Likert-style criterion scores.
 * Used both for teacher-vs-teacher agreement and judge-vs-teacher agreement
 * (Module H/I of the spec: "Cohen's kappa or weighted kappa where applicable").
 */

const CATEGORIES = [1, 2, 3, 4, 5];

/** Unweighted Cohen's kappa for two raters' paired categorical ratings over the same items. */
export function cohensKappa(ratingsA: number[], ratingsB: number[]): number | null {
  if (ratingsA.length !== ratingsB.length || ratingsA.length === 0) return null;
  const n = ratingsA.length;
  const k = CATEGORIES.length;
  const confusion = buildConfusionMatrix(ratingsA, ratingsB);

  const rowTotals = confusion.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = CATEGORIES.map((_, j) => confusion.reduce((sum, row) => sum + row[j], 0));

  const observedAgreement = confusion.reduce((sum, row, i) => sum + row[i], 0) / n;
  const expectedAgreement = rowTotals.reduce((sum, rowTotal, i) => sum + (rowTotal * colTotals[i]) / n, 0) / n;

  if (expectedAgreement === 1) return k > 0 ? 1 : null;
  return Number(((observedAgreement - expectedAgreement) / (1 - expectedAgreement)).toFixed(4));
}

/**
 * Quadratic-weighted Cohen's kappa — the standard choice for ordinal 1-5
 * ratings, since it penalizes a 1-vs-5 disagreement far more than a 4-vs-5
 * disagreement (unlike unweighted kappa, which treats every disagreement
 * the same).
 */
export function weightedKappa(ratingsA: number[], ratingsB: number[]): number | null {
  if (ratingsA.length !== ratingsB.length || ratingsA.length === 0) return null;
  const n = ratingsA.length;
  const k = CATEGORIES.length;
  const confusion = buildConfusionMatrix(ratingsA, ratingsB);

  const rowTotals = confusion.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = CATEGORIES.map((_, j) => confusion.reduce((sum, row) => sum + row[j], 0));

  const weight = (i: number, j: number) => ((i - j) ** 2) / ((k - 1) ** 2);

  let observedWeightedDisagreement = 0;
  let expectedWeightedDisagreement = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      observedWeightedDisagreement += weight(i, j) * (confusion[i][j] / n);
      expectedWeightedDisagreement += weight(i, j) * ((rowTotals[i] * colTotals[j]) / (n * n));
    }
  }

  if (expectedWeightedDisagreement === 0) return null;
  return Number((1 - observedWeightedDisagreement / expectedWeightedDisagreement).toFixed(4));
}

function buildConfusionMatrix(ratingsA: number[], ratingsB: number[]): number[][] {
  const k = CATEGORIES.length;
  const matrix = Array.from({ length: k }, () => Array(k).fill(0));
  for (let idx = 0; idx < ratingsA.length; idx++) {
    const i = CATEGORIES.indexOf(Math.round(ratingsA[idx]));
    const j = CATEGORIES.indexOf(Math.round(ratingsB[idx]));
    if (i === -1 || j === -1) continue; // out-of-range score, skip rather than crash
    matrix[i][j] += 1;
  }
  return matrix;
}

export function pearsonCorrelation(a: number[], b: number[]): number | null {
  if (a.length !== b.length || a.length < 2) return null;
  const n = a.length;
  const meanA = a.reduce((s, v) => s + v, 0) / n;
  const meanB = b.reduce((s, v) => s + v, 0) / n;
  let cov = 0;
  let varA = 0;
  let varB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    cov += da * db;
    varA += da * da;
    varB += db * db;
  }
  if (varA === 0 || varB === 0) return null;
  return Number((cov / Math.sqrt(varA * varB)).toFixed(4));
}

/** Mean pairwise weighted kappa across every unique pair of raters (for >2 raters, since Cohen's kappa is inherently pairwise). */
export function meanPairwiseWeightedKappa(raterScores: number[][]): number | null {
  const pairs: number[] = [];
  for (let i = 0; i < raterScores.length; i++) {
    for (let j = i + 1; j < raterScores.length; j++) {
      const kappa = weightedKappa(raterScores[i], raterScores[j]);
      if (kappa != null) pairs.push(kappa);
    }
  }
  if (pairs.length === 0) return null;
  return Number((pairs.reduce((a, b) => a + b, 0) / pairs.length).toFixed(4));
}
