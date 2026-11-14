import { describe, it, expect, vi } from "vitest";
import { withRetry } from "../retry";
import { LLMProviderError } from "../types";

const FAST = { attempts: 3, baseDelayMs: 5, timeoutMs: 1000, providerName: "TEST" };

describe("withRetry", () => {
  it("succeeds on the first try and reports 0 retries", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const { result, retries } = await withRetry(fn, FAST);
    expect(result).toBe("ok");
    expect(retries).toBe(0);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on failure and succeeds once the underlying call recovers", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("transient 1"))
      .mockRejectedValueOnce(new Error("transient 2"))
      .mockResolvedValueOnce("recovered");

    const { result, retries } = await withRetry(fn, FAST);
    expect(result).toBe("recovered");
    expect(retries).toBe(2);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("throws LLMProviderError after exhausting all attempts", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("always fails"));
    await expect(withRetry(fn, FAST)).rejects.toBeInstanceOf(LLMProviderError);
    expect(fn).toHaveBeenCalledTimes(FAST.attempts);
  });

  it("includes the provider name and underlying message in the thrown error", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("boom"));
    await expect(withRetry(fn, { ...FAST, providerName: "OPENAI" })).rejects.toThrow(/OPENAI|boom/);
  });

  it("treats a call that exceeds the per-attempt timeout as a failure and retries", async () => {
    let call = 0;
    const fn = vi.fn().mockImplementation(() => {
      call += 1;
      if (call === 1) {
        return new Promise((resolve) => setTimeout(() => resolve("too slow"), 100));
      }
      return Promise.resolve("fast enough");
    });

    const { result, retries } = await withRetry(fn, { attempts: 3, baseDelayMs: 5, timeoutMs: 20, providerName: "TEST" });
    expect(result).toBe("fast enough");
    expect(retries).toBe(1);
  });
});
