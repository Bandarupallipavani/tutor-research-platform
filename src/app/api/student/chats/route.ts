import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { createChatSchema } from "@/lib/validation/student";
import { withDailyAiLimit } from "@/server/services/student/ai-usage";
import { createChat, listChats, sendStudentMessage } from "@/server/services/student/chat";

export async function GET() {
  try {
    const session = await requireSession();
    return NextResponse.json({ chats: await listChats(session.userId) });
  } catch (error) {
    return apiError(error);
  }
}

/** Creates a chat and, when `message` is given, sends it as the first turn in the same request. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const input = createChatSchema.parse(await req.json());
    const { message } = input;
    const create = () => createChat(session.userId, { tutorKey: input.tutorKey, topicSlug: input.topicSlug });

    if (!message) return NextResponse.json({ chat: await create(), messages: [] });

    enforceRateLimit(`student-chat:${session.userId}`, 20, 60_000);
    // The chat is created inside the limit, so reaching it doesn't leave empty chats behind.
    const sent = await withDailyAiLimit(session, "message", async () => sendStudentMessage(session.userId, (await create()).id, message));
    return NextResponse.json({ chat: sent.chat, messages: [sent.userMessage, sent.assistantMessage] });
  } catch (error) {
    return apiError(error);
  }
}
