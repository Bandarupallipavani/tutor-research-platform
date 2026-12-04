import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { safeTimeZone } from "@/lib/student/motivation";
import { getStudentProgress } from "@/server/services/student/progress";

/** `?tz=` is the browser's IANA time zone, so "today" and streaks follow the student's own calendar. */
export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const timeZone = safeTimeZone(req.nextUrl.searchParams.get("tz"));
    return NextResponse.json(await getStudentProgress(session.userId, timeZone));
  } catch (error) {
    return apiError(error);
  }
}
