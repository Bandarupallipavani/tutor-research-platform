"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toSpeakableText } from "@/lib/speech/text";
import { ListenButton } from "./listen-button";
import { usePreferences } from "./preferences-provider";
import { createChatWithMessage } from "./chat-client";

export function TopicListenSummary({ slug, title, summary }: { slug: string; title: string; summary: string }) {
  return <ListenButton id={`topic-summary-${slug}`} label="Listen" getText={() => `${title}. ${summary}`} />;
}

export function TopicActions({
  slug,
  title,
  summary,
  content,
  commonMistakes,
}: {
  slug: string;
  title: string;
  summary: string;
  content: string;
  commonMistakes: string[];
}) {
  const router = useRouter();
  const { prefs } = usePreferences();
  const [opening, setOpening] = useState(false);

  // The summary is spoken from the lesson's own summary and key mistakes, so it needs no model call and works offline.
  const spokenSummary = `${title}. ${summary}${commonMistakes.length ? ` A common mistake to watch out for: ${commonMistakes[0]}` : ""}`;
  const spokenLesson = `${title}. ${toSpeakableText(content)}${commonMistakes.length ? ` Common mistakes: ${commonMistakes.join(". ")}.` : ""}`;

  async function askTutor() {
    setOpening(true);
    try {
      const chat = await createChatWithMessage({ tutorKey: prefs.preferredTutor, topicSlug: slug, message: `Help me understand ${title}.` });
      router.push(`/learn/chat/${chat.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start the chat");
      setOpening(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ListenButton id={`topic-summary-${slug}`} variant="outline" label="Listen to summary" getText={() => spokenSummary} />
      <ListenButton id={`topic-full-${slug}`} variant="outline" label="Listen to full lesson" getText={() => spokenLesson} />
      <Button size="sm" onClick={askTutor} disabled={opening} className="h-7 px-2 text-xs">
        <MessageCircle aria-hidden /> {opening ? "Opening chat…" : "Ask the tutor about this"}
      </Button>
    </div>
  );
}
