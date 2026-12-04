import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { getOwnedChat, toClientMessage } from "@/server/services/student/chat";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const chat = await getOwnedChat(session.userId, id);
    const messages = await prisma.studentChatMessage.findMany({ where: { chatId: id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({ chat, messages: messages.map(toClientMessage) });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const session = await requireSession();
    const { id } = await params;
    await getOwnedChat(session.userId, id);
    await prisma.studentChat.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
