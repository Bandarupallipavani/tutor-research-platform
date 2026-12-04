const CODE_PLACEHOLDER = "A code example is shown on screen.";

/**
 * Turns a markdown tutor reply into plain text that sounds natural when read
 * aloud: code blocks become a short spoken note instead of being read symbol
 * by symbol, markdown punctuation is dropped, snake_case reads as words, and
 * line breaks become sentence breaks so headings don't run into the next line.
 */
export function toSpeakableText(markdown: string): string {
  let text = markdown.replace(/```[\s\S]*?```/g, `\n${CODE_PLACEHOLDER}\n`);
  text = text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, "$1$2")
    .replace(/(\w)_(?=\w)/g, "$1 ")
    .replace(/\|/g, " ");

  const lines = text
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, "")
        .replace(/^\s*>\s?/, "")
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "")
        .replace(/^[-*_]{3,}\s*$/, "")
        .trim()
    )
    .filter(Boolean)
    .map((line) => (/[.!?:;,]$/.test(line) ? line : `${line}.`));

  const deduped: string[] = [];
  for (const line of lines) {
    if (line === CODE_PLACEHOLDER && deduped[deduped.length - 1] === CODE_PLACEHOLDER) continue;
    deduped.push(line);
  }
  return deduped.join(" ").replace(/\s+/g, " ").trim();
}

/** Splits on whitespace after sentence-ending punctuation (allowing closing quotes/brackets), so no text is ever dropped. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?]["'”’)\]]*)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Deterministic fallback summary (first few sentences of the speakable text),
 * used when no LLM is configured or the summarization call fails — so voice-out
 * always works, it's just less condensed without a real model.
 */
export function extractiveSummary(markdown: string, maxSentences = 3, maxChars = 420): string {
  const speakable = toSpeakableText(markdown);
  const picked: string[] = [];
  let length = 0;
  for (const sentence of sentences(speakable)) {
    if (picked.length >= maxSentences || (picked.length > 0 && length + sentence.length > maxChars)) break;
    picked.push(sentence);
    length += sentence.length + 1;
  }
  const summary = picked.join(" ");
  if (summary) return summary.length > maxChars ? `${summary.slice(0, maxChars - 1).trimEnd()}…` : summary;
  return speakable.slice(0, maxChars);
}

/**
 * Splits text into chunks of whole sentences no longer than `maxLength`, since
 * browser speech synthesis (notably Chrome) silently stops partway through
 * long utterances.
 */
export function chunkForSpeech(text: string, maxLength = 220): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences(text)) {
    if (sentence.length > maxLength) {
      if (current) chunks.push(current);
      current = "";
      const words = sentence.split(/\s+/);
      let piece = "";
      for (const word of words) {
        if ((piece + " " + word).trim().length > maxLength) {
          chunks.push(piece);
          piece = word;
        } else {
          piece = (piece + " " + word).trim();
        }
      }
      if (piece) chunks.push(piece);
      continue;
    }
    if ((current + " " + sentence).trim().length > maxLength) {
      chunks.push(current);
      current = sentence;
    } else {
      current = (current + " " + sentence).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}
