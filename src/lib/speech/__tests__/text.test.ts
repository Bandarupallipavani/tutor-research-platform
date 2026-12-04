import { describe, it, expect } from "vitest";
import { chunkForSpeech, extractiveSummary, toSpeakableText } from "../text";

describe("toSpeakableText", () => {
  it("replaces fenced code blocks with a short spoken note instead of reading symbols", () => {
    const out = toSpeakableText("Here is factorial:\n```python\ndef f(n):\n    return 1 if n <= 1 else n * f(n - 1)\n```\nTry it.");
    expect(out).toContain("A code example is shown on screen.");
    expect(out).not.toContain("def f");
    expect(out).not.toContain("```");
  });

  it("strips markdown emphasis, headings, links, inline code and list markers", () => {
    const out = toSpeakableText("## Base case\n- The **base case** stops it\n- See [docs](https://x.y) and `f(0)`");
    expect(out).toBe("Base case. The base case stops it. See docs and f(0).");
  });

  it("reads snake_case identifiers as separate words", () => {
    expect(toSpeakableText("Call base_case_check first.")).toBe("Call base case check first.");
  });

  it("collapses consecutive code blocks into one spoken note", () => {
    const out = toSpeakableText("```\na\n```\n```\nb\n```");
    expect(out.match(/code example/g)).toHaveLength(1);
  });
});

describe("extractiveSummary", () => {
  it("keeps only the first few sentences", () => {
    const text = "One. Two. Three. Four. Five.";
    expect(extractiveSummary(text, 3)).toBe("One. Two. Three.");
  });

  it("respects the character budget", () => {
    const long = Array.from({ length: 10 }, (_, i) => `Sentence number ${i} is here with some words.`).join(" ");
    expect(extractiveSummary(long, 10, 100).length).toBeLessThanOrEqual(100);
  });

  it("returns something speakable even for text without sentence punctuation", () => {
    expect(extractiveSummary("just a fragment")).toBe("just a fragment.");
  });

  it("keeps a sentence that ends in a closing quote instead of dropping it", () => {
    const reply = 'Let\'s think about "What is a base case?" together first. What happens if n is 0?';
    expect(extractiveSummary(reply)).toBe(reply);
  });
});

describe("chunkForSpeech", () => {
  it("keeps every chunk under the limit and loses no words", () => {
    const text = Array.from({ length: 30 }, (_, i) => `This is sentence ${i}.`).join(" ");
    const chunks = chunkForSpeech(text, 60);
    expect(chunks.every((c) => c.length <= 60)).toBe(true);
    expect(chunks.join(" ").split(/\s+/)).toEqual(text.split(/\s+/));
  });

  it("splits a single over-long sentence on word boundaries", () => {
    const sentence = `${"word ".repeat(80).trim()}.`;
    const chunks = chunkForSpeech(sentence, 50);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 50)).toBe(true);
  });
});
