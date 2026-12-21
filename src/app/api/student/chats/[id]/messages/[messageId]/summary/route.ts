import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { extractiveSummary } from "@/lib/speech/text";
import { withDailyAiLimit } from "@/server/services/student/ai-usage";
import { getOwnedChat, getSpokenSummaryCache, storeSpokenSummary } from "@/server/services/student/chat";
import { summarizeForSpeech } from "@/server/services/student/speech-summary";

/** Short spoken-friendly summary of one tutor reply, generated once and cached on the message. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  try {
    const session = await requireSession();
    const { id, messageId } = await params;
    await getOwnedChat(session.userId, id);

    const { message, cached } = await getSpokenSummaryCache(messageId);
    if (message.chatId !== id || message.role !== "ASSISTANT") throw new AuthError("Message not found", 404);
    if (cached) return NextResponse.json({ summary: cached, cached: true });

    enforceRateLimit(`student-summary:${session.userId}`, 30, 60_000);
    try {
      const { summary, source } = await withDailyAiLimit(session, "voice", () => summarizeForSpeech(message.content));
      await storeSpokenSummary(message, summary, source);
      return NextResponse.json({ summary, cached: false, source });
    } catch (error) {
      if (!(error instanceof AuthError) || error.status !== 429) throw error;
      // Over the daily limit: still read something aloud, using the free summary. Not stored, so a better one can be made tomorrow.
      return NextResponse.json({ summary: extractiveSummary(message.content), cached: false, source: "extractive" });
    }
  } catch (error) {
    return apiError(error);
  }
}
