/**
 * Sessions issued before the last password change are no longer valid. Token times are whole seconds, so the change
 * time is rounded down: the new session issued right after a change must still count as valid.
 */
export function issuedBeforePasswordChange(issuedAtSeconds: number, passwordChangedAt: Date | null): boolean {
  return passwordChangedAt !== null && issuedAtSeconds < Math.floor(passwordChangedAt.getTime() / 1000);
}
