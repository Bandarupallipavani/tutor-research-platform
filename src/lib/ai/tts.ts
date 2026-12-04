import OpenAI from "openai";

export function serverTtsAvailable(): boolean {
  return !!process.env.OPENAI_API_KEY && process.env.LLM_FORCE_MOCK !== "true";
}

/** Higher-quality server-side speech via OpenAI TTS; callers fall back to the browser's built-in voice when this isn't configured. */
export async function synthesizeSpeech(text: string): Promise<ArrayBuffer> {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.audio.speech.create({
    model: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
    voice: process.env.OPENAI_TTS_VOICE ?? "coral",
    input: text,
    instructions: "Speak like a warm, encouraging tutor talking to a student. Clear and unhurried.",
    response_format: "mp3",
  });
  return response.arrayBuffer();
}
