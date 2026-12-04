import { describe, it, expect } from "vitest";
import { balancedOptionOrder } from "../balance";

const opts = () => [
  { id: "right", isCorrect: true },
  { id: "w1", isCorrect: false },
  { id: "w2", isCorrect: false },
  { id: "w3", isCorrect: false },
];

describe("balancedOptionOrder", () => {
  it("puts question i's correct answer at position i mod 4, keeping distractor order", () => {
    expect(balancedOptionOrder(opts(), 0).map((o) => o.id)).toEqual(["right", "w1", "w2", "w3"]);
    expect(balancedOptionOrder(opts(), 2).map((o) => o.id)).toEqual(["w1", "w2", "right", "w3"]);
    expect(balancedOptionOrder(opts(), 7).map((o) => o.id)).toEqual(["w1", "w2", "w3", "right"]);
  });

  it("spreads a 20-question bank's correct answers evenly: 5 at each of A–D", () => {
    const positions = Array.from({ length: 20 }, (_, i) => balancedOptionOrder(opts(), i).findIndex((o) => o.isCorrect));
    for (const p of [0, 1, 2, 3]) expect(positions.filter((x) => x === p)).toHaveLength(5);
  });

  it("is a no-op for a question without a marked correct option", () => {
    const none = [{ id: "a", isCorrect: false }];
    expect(balancedOptionOrder(none, 3)).toEqual(none);
  });
});
