import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { tutorChatSchema } from "@/lib/validation/chat";
import { runTutorTurn } from "@/server/services/tutors";

/**
 * Picks an active model config whose provider actually has a key configured
 * in this environment, falling back to MOCK — rather than defaulting to
 * whichever provider sorts first alphabetically and silently running mock
 * output under a real provider's display name via the client's generic
 * no-key fallback.
 */
async function pickDefaultModelConfig() {
  const keyedProvider =
    process.env.OPENAI_API_KEY ? "OPENAI" : process.env.GOOGLE_GEMINI_API_KEY ? "GEMINI" : process.env.GROQ_API_KEY ? "GROQ" : "MOCK";
  const preferred = await prisma.modelConfiguration.findFirst({ where: { isActive: true, provider: keyedProvider } });
  if (preferred) return preferred;
  return prisma.modelConfiguration.findFirstOrThrow({ where: { isActive: true, provider: "MOCK" } });
}

/**
 * Live, human-facing tutor chat (spec Module C "chat interface" / "tutor
 * selection") — a real person picks a teaching strategy and talks to it
 * directly. This is deliberately NOT persisted as a Conversation/
 * ExperimentRun: that schema is for the automated simulated-student
 * research pipeline. Session state (conversation history, Hybrid's
 * HybridState) is round-tripped by the client on every call instead.
 */
export async function POST(req: NextRequest) {
  try {
    await requireSession();
    const input = tutorChatSchema.parse(await req.json());

    const tutorAgent = await prisma.tutorAgent.findUniqueOrThrow({
      where: { key: input.tutorKey },
      include: { promptVersions: { where: { isActive: true }, orderBy: { version: "desc" }, take: 1 } },
    });
    const promptVersion = tutorAgent.promptVersions[0];
    if (!promptVersion) {
      return NextResponse.json({ error: "No active prompt version for this tutor — seed the database first." }, { status: 409 });
    }

    const modelConfig = input.modelConfigId
      ? await prisma.modelConfiguration.findUniqueOrThrow({ where: { id: input.modelConfigId } })
      : await pickDefaultModelConfig();

    const result = await runTutorTurn(input.tutorKey, {
      modelConfig,
      systemPrompt: promptVersion.systemPrompt,
      history: input.history,
      priorState: input.priorState,
    });

    return NextResponse.json({
      content: result.content,
      metadata: result.metadata,
      usage: result.usage,
      modelUsed: modelConfig.displayName,
    });
  } catch (error) {
    return apiError(error);
  }
}
