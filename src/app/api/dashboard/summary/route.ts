import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { getDashboardSummary } from "@/server/services/dashboard/summary";

export async function GET() {
  try {
    await requireSession();
    const summary = await getDashboardSummary();
    return NextResponse.json(summary);
  } catch (error) {
    return apiError(error);
  }
}
