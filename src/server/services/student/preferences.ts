import { prisma } from "@/lib/db/prisma";
import type { Preferences } from "@/lib/validation/student";

export const DEFAULT_PREFERENCES: Preferences = {
  autoVoice: false,
  voiceMode: "summary",
  speechRate: 1,
  voiceName: null,
  textSize: "normal",
  dailyGoal: 5,
  preferredTutor: "hybrid",
};

export async function getPreferences(userId: string): Promise<Preferences> {
  const pref = await prisma.studentPreference.findUnique({ where: { userId } });
  if (!pref) return DEFAULT_PREFERENCES;
  return {
    autoVoice: pref.autoVoice,
    voiceMode: pref.voiceMode === "full" ? "full" : "summary",
    speechRate: pref.speechRate,
    voiceName: pref.voiceName,
    textSize: pref.textSize === "large" || pref.textSize === "xlarge" ? pref.textSize : "normal",
    dailyGoal: pref.dailyGoal,
    preferredTutor: pref.preferredTutor === "socratic" || pref.preferredTutor === "direct" ? pref.preferredTutor : "hybrid",
  };
}

export async function savePreferences(userId: string, prefs: Preferences): Promise<Preferences> {
  await prisma.studentPreference.upsert({
    where: { userId },
    create: { userId, ...prefs },
    update: prefs,
  });
  return prefs;
}
