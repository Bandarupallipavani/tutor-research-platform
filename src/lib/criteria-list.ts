import { JUDGE_CRITERIA, JUDGE_RUBRIC } from "@/server/services/judge/rubric";

export const JUDGE_CRITERIA_LIST = JUDGE_CRITERIA.map((key) => ({
  key,
  title: JUDGE_RUBRIC[key].title,
}));
