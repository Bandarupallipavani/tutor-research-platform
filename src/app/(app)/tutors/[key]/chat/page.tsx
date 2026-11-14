"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const TUTOR_META: Record<string, { label: string; color: string; description: string }> = {
  socratic: { label: "Socratic", color: "var(--chart-1)", description: "Guides you to the answer through questions — never tells you outright." },
  direct: { label: "Direct-Answer", color: "var(--chart-2)", description: "Explains concepts and gives complete answers up front." },
  hybrid: { label: "Hybrid Adaptive", color: "var(--chart-3)", description: "Starts Socratic; switches to a direct explanation after two stuck attempts." },
};

export default function TutorChatPage() {
  const { key } = useParams<{ key: string }>();
  const meta = TUTOR_META[key] ?? { label: key, color: "var(--chart-4)", description: "" };

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const priorStateRef = useRef<Record<string, unknown> | undefined>(undefined);
  const lastHintRef = useRef<string | null>(null);

  async function handleSend() {
    const content = input.trim();
    if (!content || sending) return;
    const nextHistory: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/tutor-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorKey: key, history: nextHistory, priorState: priorStateRef.current }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Chat request failed");
      const body = await res.json();
      priorStateRef.current = body.metadata;
      lastHintRef.current = typeof body.metadata?.lastAction === "string" ? body.metadata.lastAction : null;
      setMessages((prev) => [...prev, { role: "assistant", content: body.content }]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{meta.label} Tutor</h1>
            <Badge style={{ backgroundColor: meta.color, color: "white", border: "none" }}>{meta.label}</Badge>
            {lastHintRef.current === "direct_explanation" && <Badge variant="secondary">switched to direct explanation</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{meta.description}</p>
        </div>
      </div>

      <Card className="flex-1">
        <CardHeader>
          <CardTitle className="text-sm">Conversation</CardTitle>
          <CardDescription>Ask about recursion — base cases, the call stack, Fibonacci, Tower of Hanoi, and more.</CardDescription>
        </CardHeader>
        <CardContent className="flex min-h-[320px] flex-col gap-3">
          {messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Say hello to start the conversation.</p>}
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                m.role === "assistant" ? "self-start bg-muted" : "self-end bg-primary text-primary-foreground"
              )}
              style={m.role === "assistant" ? { borderLeft: `3px solid ${meta.color}` } : undefined}
            >
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Type a message…"
          className="min-h-10"
        />
        <Button onClick={handleSend} disabled={sending}>
          {sending ? "Sending…" : "Send"}
        </Button>
      </div>
    </div>
  );
}
