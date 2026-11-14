import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/guard";

export function apiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", issues: error.issues },
      { status: 400 }
    );
  }
  if (error instanceof Error) {
    // Never swallow unexpected errors silently — log server-side, but avoid
    // leaking internal details (stack traces, connection strings) to clients.
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  console.error("Unknown error", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
