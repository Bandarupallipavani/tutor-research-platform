import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { safeTimeZone } from "@/lib/student/motivation";
import { getStudentPerformance } from "@/server/services/student/performance";

/** `?tz=` is the viewer's IANA time zone, used for the daily activity chart and streak. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("ADMIN", "RESEARCHER", "TEACHER");
    const { id } = await params;
    return NextResponse.json(await getStudentPerformance(id, safeTimeZone(req.nextUrl.searchParams.get("tz"))));
  } catch (error) {
    return apiError(error);
  }
}
