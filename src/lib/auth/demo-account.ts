/** Demo accounts (created by the seed) share one password among everyone shown the demo. */
export const DEMO_EMAIL_DOMAIN = "@demo.tutor-research.local";

export function isDemoAccount(email: string): boolean {
  return email.toLowerCase().endsWith(DEMO_EMAIL_DOMAIN);
}
