export interface RunResult {
  provider: string;
  /** Set when the run logged that it fell back to the mock provider. */
  usedMockFallback: boolean;
  improvement: number;
  quality: number;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Averages over an experiment's completed runs; null before any have completed. */
export function summarizeRuns(runs: RunResult[]) {
  if (runs.length === 0) return null;
  return {
    improvement: Math.round(mean(runs.map((r) => r.improvement))),
    quality: Number(mean(runs.map((r) => r.quality)).toFixed(1)),
    usesMock: runs.some((r) => r.provider === "MOCK" || r.usedMockFallback),
  };
}
