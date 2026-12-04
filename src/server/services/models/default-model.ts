import { prisma } from "@/lib/db/prisma";

/**
 * Picks an active model config whose provider actually has a key configured in
 * this environment, falling back to MOCK — rather than defaulting to whichever
 * provider sorts first alphabetically and silently running mock output under a
 * real provider's display name via callLLM's no-key fallback.
 */
export async function pickDefaultModelConfig() {
  const keyedProvider = process.env.OPENAI_API_KEY
    ? "OPENAI"
    : process.env.GOOGLE_GEMINI_API_KEY
      ? "GEMINI"
      : process.env.GROQ_API_KEY
        ? "GROQ"
        : "MOCK";
  const preferred = await prisma.modelConfiguration.findFirst({ where: { isActive: true, provider: keyedProvider } });
  if (preferred) return preferred;
  return prisma.modelConfiguration.findFirstOrThrow({ where: { isActive: true, provider: "MOCK" } });
}
