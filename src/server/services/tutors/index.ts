import { socraticPolicy } from "./socratic";
import { directPolicy } from "./direct";
import { hybridPolicy } from "./hybrid";
import type { TutorContext, TutorPolicy, TutorTurnResult } from "./types";

export const TUTOR_POLICIES: Record<string, TutorPolicy> = {
  socratic: socraticPolicy,
  direct: directPolicy,
  hybrid: hybridPolicy,
};

export async function runTutorTurn(tutorKey: string, ctx: TutorContext): Promise<TutorTurnResult> {
  const policy = TUTOR_POLICIES[tutorKey];
  if (!policy) throw new Error(`Unknown tutor strategy: ${tutorKey}`);
  return policy.generateTurn(ctx);
}

export type { TutorContext, TutorPolicy, TutorTurnResult } from "./types";
export { SHARED_BASE_PROMPT, buildSystemPrompt } from "./base-prompt";
export { SOCRATIC_POLICY_PROMPT, DIRECT_POLICY_PROMPT, HYBRID_POLICY_PROMPT } from "./prompts";
