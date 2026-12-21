import { createHash, timingSafeEqual } from "node:crypto";

function configuredCode(): string | null {
  return process.env.SIGNUP_CODE?.trim() || null;
}

/** Registration is open to anyone unless SIGNUP_CODE is set. */
export function signupCodeRequired(): boolean {
  return configuredCode() !== null;
}

/** Ignores case and surrounding spaces, since people type the code from a board or a message. */
export function signupCodeAccepted(entered: string | undefined): boolean {
  const expected = configuredCode();
  if (expected === null) return true;
  const digest = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest();
  return timingSafeEqual(digest(entered ?? ""), digest(expected));
}
