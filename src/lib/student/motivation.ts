const CATEGORY_LABELS: Record<string, string> = {
  base_case: "Base cases",
  recursive_call: "Recursive calls",
  call_stack: "Call stack",
  return_values: "Return values",
  execution_tracing: "Execution tracing",
  infinite_recursion: "Infinite recursion",
  recursion_tree: "Recursion trees",
  time_complexity: "Time complexity",
  space_complexity: "Space complexity",
  recursive_algorithms: "Recursive algorithms",
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

const CORRECT_MESSAGES = [
  "Correct! Nice work.",
  "That's right — well reasoned.",
  "Correct! You're building real understanding.",
  "Spot on!",
];

const INCORRECT_MESSAGES = [
  "Not quite — and that's how learning happens. Read the explanation, then keep going.",
  "Close one. Check the explanation; this exact mistake trips up a lot of students.",
  "Not this time. Mistakes like this are where the real learning is — have a look at why.",
];

/** `index` just varies the wording deterministically (e.g. the question number). */
export function answerEncouragement(isCorrect: boolean, correctStreak: number, index = 0): string {
  if (!isCorrect) return INCORRECT_MESSAGES[index % INCORRECT_MESSAGES.length];
  if (correctStreak >= 5) return `You're on fire — ${correctStreak} correct in a row!`;
  if (correctStreak === 3) return "Three in a row! It's really clicking.";
  if (correctStreak === 2) return "Two in a row — you're getting the hang of this!";
  return CORRECT_MESSAGES[index % CORRECT_MESSAGES.length];
}

export function quizEncouragement(scorePct: number, previousBestPct: number | null): { headline: string; message: string } {
  if (previousBestPct != null && scorePct > previousBestPct) {
    return {
      headline: "New personal best!",
      message: `You beat your previous best of ${Math.round(previousBestPct)}%. Your practice is paying off.`,
    };
  }
  if (scorePct >= 90) return { headline: "Outstanding!", message: "You clearly understand this material. Try teaching it to the tutor next!" };
  if (scorePct >= 70) return { headline: "Great job!", message: "Solid understanding — review the ones you missed to lock it in." };
  if (scorePct >= 50) return { headline: "Good progress!", message: "You're more than halfway there. A chat with the tutor on the tricky topics will help." };
  return {
    headline: "Every attempt builds understanding",
    message: "Recursion is genuinely hard at first. Go through the explanations, ask the tutor, and try again — you'll see the improvement.",
  };
}

export function dailyGoalMessage(answeredToday: number, goal: number): string {
  if (goal <= 0) return "Set a daily goal in Settings to build a learning habit.";
  if (answeredToday >= goal) return "Daily goal reached — great habit! Anything more today is a bonus.";
  const left = goal - answeredToday;
  if (answeredToday === 0) return `Answer ${goal} question${goal === 1 ? "" : "s"} today to keep your learning habit going.`;
  return `Just ${left} more question${left === 1 ? "" : "s"} to reach today's goal.`;
}

/** Falls back to UTC for an unknown or malformed IANA time zone instead of throwing. */
export function safeTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

/** Calendar day (YYYY-MM-DD) in the student's own time zone, so "today" and streaks follow their clock, not the server's. */
export function localDateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function shiftDateKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Consecutive active days ending today — or ending yesterday when the student
 * hasn't been active yet today, so a streak doesn't look broken first thing
 * in the morning.
 */
export function computeStreak(activeDays: Iterable<string>, todayKey: string): number {
  const days = new Set(activeDays);
  let cursor = days.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive correct answers in chronological order. */
export function longestCorrectRun(answersInOrder: boolean[]): number {
  let best = 0;
  let current = 0;
  for (const correct of answersInOrder) {
    current = correct ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

export interface AchievementStats {
  quizzesCompleted: number;
  totalCorrect: number;
  longestCorrectRun: number;
  perfectQuizzes: number;
  streakDays: number;
  questionsAsked: number;
  categoriesAnswered: number;
  totalCategories: number;
  bestCategoryAccuracy: { accuracy: number; answered: number } | null;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: { current: number; target: number };
}

function achievement(id: string, title: string, description: string, current: number, target: number): Achievement {
  return { id, title, description, earned: current >= target, progress: { current: Math.min(current, target), target } };
}

/** Computed from real activity each time (never stored), so a badge can't drift from the data behind it. */
export function computeAchievements(stats: AchievementStats): Achievement[] {
  const masteredTopic =
    stats.bestCategoryAccuracy && stats.bestCategoryAccuracy.answered >= 5 && stats.bestCategoryAccuracy.accuracy >= 0.8 ? 1 : 0;
  return [
    achievement("first-steps", "First steps", "Complete your first practice quiz.", stats.quizzesCompleted, 1),
    achievement("ten-correct", "Getting it", "Answer 10 questions correctly.", stats.totalCorrect, 10),
    achievement("fifty-correct", "Recursion regular", "Answer 50 questions correctly.", stats.totalCorrect, 50),
    achievement("hot-streak", "Hot streak", "Get 5 answers right in a row.", stats.longestCorrectRun, 5),
    achievement("perfect-score", "Perfect score", "Score 100% on a quiz of 5 or more questions.", stats.perfectQuizzes, 1),
    achievement("habit-3", "Building a habit", "Learn 3 days in a row.", stats.streakDays, 3),
    achievement("habit-7", "Week-long learner", "Learn 7 days in a row.", stats.streakDays, 7),
    achievement("curious-mind", "Curious mind", "Ask the tutor 10 questions.", stats.questionsAsked, 10),
    achievement("topic-master", "Topic master", "Reach 80% accuracy in a topic (at least 5 answers).", masteredTopic, 1),
    achievement("all-rounder", "All-rounder", "Answer questions from every topic.", stats.categoriesAnswered, Math.max(1, stats.totalCategories)),
  ];
}
