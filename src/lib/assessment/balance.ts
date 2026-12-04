/**
 * Places question i's correct option at position (i mod optionCount), keeping the distractors in their original
 * relative order. Across a 20-item, 4-option bank that puts the correct answer at A, B, C and D exactly five times
 * each, so neither students nor simulated learners can score by position.
 */
export function balancedOptionOrder<T extends { isCorrect: boolean }>(options: T[], questionIndex: number): T[] {
  const correct = options.find((o) => o.isCorrect);
  if (!correct || options.length === 0) return options;
  const ordered = options.filter((o) => o !== correct);
  ordered.splice(questionIndex % options.length, 0, correct);
  return ordered;
}
