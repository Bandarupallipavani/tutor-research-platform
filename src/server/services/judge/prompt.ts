import { buildRubricText, JUDGE_CRITERIA } from "./rubric";

export interface JudgeTranscriptTurn {
  role: "TUTOR" | "STUDENT";
  content: string;
  turnIndex: number;
}

export function buildJudgePrompt(params: {
  tutorStrategyLabel: string;
  studentProfileLabel: string;
  transcript: JudgeTranscriptTurn[];
}): { system: string; user: string } {
  const system = `You are an impartial educational-evaluation judge. You did NOT participate in this conversation and have no
stake in which teaching strategy looks better — evaluate strictly on the merits using the rubric below. Apply the
exact same rubric and standard regardless of which tutor strategy produced the conversation.

Scoring rubric (1-5 per criterion, 5 is always best):

${buildRubricText()}

Respond with ONLY a single JSON object matching this exact shape, no prose outside the JSON:
{
  "overallScore": number (1-5, the rubric-weighted average across all five criteria),
  "criteria": [
    { "criterion": "CORRECTNESS", "score": number, "explanation": string, "evidence": string[] },
    { "criterion": "CLARITY", "score": number, "explanation": string, "evidence": string[] },
    { "criterion": "HINT_QUALITY", "score": number, "explanation": string, "evidence": string[] },
    { "criterion": "PROMOTION_OF_THINKING", "score": number, "explanation": string, "evidence": string[] },
    { "criterion": "ANSWER_LEAKAGE", "score": number, "explanation": string, "evidence": string[] }
  ],
  "answerLeakageInstances": string[] (quote or paraphrase each instance, empty array if none),
  "teachingMistakes": string[] (empty array if none observed),
  "improvementSuggestions": string[]
}
All ${JUDGE_CRITERIA.length} criteria must be present, each with evidence referencing specific turns from the transcript below.`;

  const user = `Tutor strategy under evaluation: ${params.tutorStrategyLabel}
Simulated student profile: ${params.studentProfileLabel}

Conversation transcript:
${params.transcript.map((t) => `[turn ${t.turnIndex}] ${t.role}: ${t.content}`).join("\n\n")}`;

  return { system, user };
}
