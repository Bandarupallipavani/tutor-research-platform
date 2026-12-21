import { afterEach, describe, expect, it, vi } from "vitest";
import { signupCodeAccepted, signupCodeRequired } from "../signup-code";
import { issuedBeforePasswordChange } from "../session-validity";
import { isDemoAccount } from "../demo-account";

afterEach(() => vi.unstubAllEnvs());

describe("sign-up code", () => {
  it("leaves registration open when no code is set, including a blank one", () => {
    for (const value of ["", "   "]) {
      vi.stubEnv("SIGNUP_CODE", value);
      expect(signupCodeRequired()).toBe(false);
      expect(signupCodeAccepted(undefined)).toBe(true);
    }
  });

  it("rejects a missing or wrong code once one is set", () => {
    vi.stubEnv("SIGNUP_CODE", "Recursion-2026");
    expect(signupCodeRequired()).toBe(true);
    for (const entered of [undefined, "", "recursion", "Recursion-20266"]) expect(signupCodeAccepted(entered)).toBe(false);
  });

  it("ignores case and surrounding spaces", () => {
    vi.stubEnv("SIGNUP_CODE", " Recursion-2026 ");
    expect(signupCodeAccepted("  recursion-2026")).toBe(true);
  });
});

describe("issuedBeforePasswordChange", () => {
  const changedAt = new Date("2026-12-21T10:00:00.900Z");
  const seconds = Math.floor(changedAt.getTime() / 1000);

  it("ends older sessions and keeps the one issued in the same second as the change", () => {
    expect(issuedBeforePasswordChange(seconds - 1, changedAt)).toBe(true);
    expect(issuedBeforePasswordChange(seconds, changedAt)).toBe(false);
  });

  it("keeps every session if the password was never changed", () => {
    expect(issuedBeforePasswordChange(0, null)).toBe(false);
  });
});

describe("isDemoAccount", () => {
  it("matches only the demo domain", () => {
    expect(isDemoAccount("student@demo.tutor-research.local")).toBe(true);
    expect(isDemoAccount("admin@tutor-research.local")).toBe(false);
  });
});
