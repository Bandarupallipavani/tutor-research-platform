import { NextResponse } from "next/server";
import { requireResearchAccess } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { getDashboardSummary } from "@/server/services/dashboard/summary";

export async function GET() {
  try {
    await requireResearchAccess();
    const summary = await getDashboardSummary();
    return NextResponse.json(summary);
  } catch (error) {
    return apiError(error);
  }
}
