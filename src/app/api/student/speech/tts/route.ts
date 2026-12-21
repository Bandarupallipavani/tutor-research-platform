import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { ttsSchema } from "@/lib/validation/student";
import { withDailyAiLimit } from "@/server/services/student/ai-usage";
import { serverTtsAvailable, synthesizeSpeech } from "@/lib/ai/tts";

/** Tells the client whether to request server audio or use the browser's built-in voice. */
export async function GET() {
  try {
    await requireSession();
    return NextResponse.json({ serverTts: serverTtsAvailable() });
  } catch (error) {
    return apiError(error);
  }
}

/** Over the daily limit this returns 429, and the browser reads with its own voice instead. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    if (!serverTtsAvailable()) {
      return NextResponse.json({ error: "Server voice isn't configured; use the browser voice." }, { status: 501 });
    }
    const { text } = ttsSchema.parse(await req.json());
    enforceRateLimit(`student-tts:${session.userId}`, 30, 60_000);
    const audio = await withDailyAiLimit(session, "voice", () => synthesizeSpeech(text));
    return new NextResponse(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
