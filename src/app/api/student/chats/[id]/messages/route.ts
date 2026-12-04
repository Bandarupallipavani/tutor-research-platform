import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { sendMessageSchema } from "@/lib/validation/student";
import { sendStudentMessage } from "@/server/services/student/chat";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const { content } = sendMessageSchema.parse(await req.json());
    enforceRateLimit(`student-chat:${session.userId}`, 20, 60_000);
    return NextResponse.json(await sendStudentMessage(session.userId, id, content));
  } catch (error) {
    return apiError(error);
  }
}
