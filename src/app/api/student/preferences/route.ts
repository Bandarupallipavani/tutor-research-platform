import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { preferencesSchema } from "@/lib/validation/student";
import { getPreferences, savePreferences } from "@/server/services/student/preferences";

export async function GET() {
  try {
    const session = await requireSession();
    return NextResponse.json({ preferences: await getPreferences(session.userId) });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireSession();
    const prefs = preferencesSchema.parse(await req.json());
    return NextResponse.json({ preferences: await savePreferences(session.userId, prefs) });
  } catch (error) {
    return apiError(error);
  }
}
