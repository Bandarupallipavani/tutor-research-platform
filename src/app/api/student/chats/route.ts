import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { createChatSchema } from "@/lib/validation/student";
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
    const chat = await createChat(session.userId, { tutorKey: input.tutorKey, topicSlug: input.topicSlug });

    if (!input.message) return NextResponse.json({ chat, messages: [] });

    enforceRateLimit(`student-chat:${session.userId}`, 20, 60_000);
    const sent = await sendStudentMessage(session.userId, chat.id, input.message);
    return NextResponse.json({ chat: sent.chat, messages: [sent.userMessage, sent.assistantMessage] });
  } catch (error) {
    return apiError(error);
  }
}
