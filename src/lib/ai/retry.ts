import { LLMProviderError } from "./types";

interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  timeoutMs: number;
  providerName: string;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`timed out after ${timeoutMs}ms`)),
      timeoutMs
    );
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/** Retries transient failures with exponential backoff + jitter, and enforces a per-attempt timeout. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: RetryOptions
): Promise<{ result: T; retries: number }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < opts.attempts; attempt++) {
    try {
      const result = await withTimeout(fn(), opts.timeoutMs);
      return { result, retries: attempt };
    } catch (err) {
      lastError = err;
      if (attempt < opts.attempts - 1) {
        const delay = opts.baseDelayMs * 2 ** attempt + Math.random() * 100;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw new LLMProviderError(
    `LLM call failed after ${opts.attempts} attempts: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
    opts.providerName,
    lastError
  );
}
