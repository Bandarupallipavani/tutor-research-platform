import "server-only";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSession, SessionPayload } from "./session";
import { issuedBeforePasswordChange } from "./session-validity";

export class AuthError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * The session cookie proves identity; the role is re-read from the database on
 * every check so an admin changing someone's role takes effect immediately
 * instead of when their 7-day token expires.
 */
export async function getCurrentUser(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, role: true, passwordChangedAt: true },
  });
  if (!user || issuedBeforePasswordChange(session.issuedAt, user.passwordChangedAt)) return null;
  return { userId: user.id, email: user.email, name: user.name, role: user.role };
}

export async function requireSession(): Promise<SessionPayload> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Not authenticated", 401);
  return user;
}

export async function requireRole(...roles: UserRole[]): Promise<SessionPayload> {
  const session = await requireSession();
  if (!roles.includes(session.role)) {
    throw new AuthError("Insufficient permissions", 403);
  }
  return session;
}

/** Read access to the research workspace: every role except STUDENT. */
export function requireResearchAccess(): Promise<SessionPayload> {
  return requireRole("ADMIN", "RESEARCHER", "TEACHER", "VIEWER");
}

/** Creating or running research (projects, experiments, assignments). */
export function requireResearcher(): Promise<SessionPayload> {
  return requireRole("ADMIN", "RESEARCHER");
}

/** Roles that may see named students' results. VIEWER is left out: it is for looking at research data. */
export function canViewStudentPerformance(role: UserRole): boolean {
  return role === "ADMIN" || role === "RESEARCHER" || role === "TEACHER";
}

export function isStudent(role: UserRole): boolean {
  return role === "STUDENT";
}
