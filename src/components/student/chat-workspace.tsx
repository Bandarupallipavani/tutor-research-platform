"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, History, Mic, MicOff, Plus, SendHorizontal, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toSpeakableText } from "@/lib/speech/text";
import { STARTER_PROMPTS, TUTOR_STYLES, tutorStyle } from "@/lib/student/tutor-styles";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { usePreferences } from "./preferences-provider";
import { useSpeech } from "./speech-provider";
import { ListenButton } from "./listen-button";
import { Markdown } from "./markdown";
import {
  type ClientChat,
  type ClientChatMessage,
  createChatWithMessage,
  fetchSpokenSummary,
  takeJustCreatedChat,
} from "./chat-client";

async function fetchChats(): Promise<ClientChat[] | null> {
  const res = await fetch("/api/student/chats");
  return res.ok ? (await res.json()).chats : null;
}

export function ChatWorkspace({ chatId }: { chatId?: string }) {
  const router = useRouter();
  const { prefs } = usePreferences();
  const { speak } = useSpeech();

  const [initial] = useState(() => (chatId ? takeJustCreatedChat(chatId) : undefined));
  const [chats, setChats] = useState<ClientChat[] | null>(null);
  const [chat, setChat] = useState<ClientChat | null>(initial?.chat ?? null);
  const [messages, setMessages] = useState<ClientChatMessage[]>(initial?.messages ?? []);
  const [loadingChat, setLoadingChat] = useState(!!chatId && !initial);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [tutorKey, setTutorKey] = useState<string>(prefs.preferredTutor);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dictationBaseRef = useRef("");

  const recognition = useSpeechRecognition((text) => {
    setInput(dictationBaseRef.current ? `${dictationBaseRef.current} ${text}` : text);
  });

  const loadChats = useCallback(() => fetchChats().then((list) => list && setChats(list)), []);

  const speakReply = useCallback(
    async (forChatId: string, message: ClientChatMessage) => {
      try {
        const full = prefs.voiceMode === "full";
        const text = full ? toSpeakableText(message.content) : await fetchSpokenSummary(forChatId, message.id);
        await speak(text, `${message.id}:${full ? "full" : "summary"}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Couldn't read the reply aloud");
      }
    },
    [prefs.voiceMode, speak]
  );

  useEffect(() => {
    fetchChats().then((list) => list && setChats(list));
  }, []);

  useEffect(() => {
    if (!chatId || initial) return;
    (async () => {
      const res = await fetch(`/api/student/chats/${chatId}`);
      if (!res.ok) {
        toast.error("That chat couldn't be found.");
        router.replace("/learn/chat");
        return;
      }
      const body = await res.json();
      setChat(body.chat);
      setMessages(body.messages);
      setLoadingChat(false);
    })();
  }, [chatId, initial, router]);

  // A chat created on the previous screen hands over its first reply here, so auto-read starts after navigation.
  useEffect(() => {
    if (initial?.autoSpeakId && prefs.autoVoice) {
      const reply = initial.messages.find((m) => m.id === initial.autoSpeakId);
      if (reply) speakReply(initial.chat.id, reply);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || sending) return;
    recognition.stop();
    setSending(true);
    setInput("");
    const pendingId = `pending-${Date.now()}`;
    setMessages((m) => [...m, { id: pendingId, role: "user", content, pending: true }]);

    try {
      if (!chat) {
        const created = await createChatWithMessage({ tutorKey, message: content });
        router.replace(`/learn/chat/${created.id}`);
        return;
      }
      const res = await fetch(`/api/student/chats/${chat.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "The tutor couldn't reply. Please try again.");
      setMessages((m) => [...m.filter((x) => x.id !== pendingId), body.userMessage, body.assistantMessage]);
      loadChats();
      if (prefs.autoVoice) speakReply(chat.id, body.assistantMessage);
    } catch (err) {
      setMessages((m) => m.filter((x) => x.id !== pendingId));
      setInput(content);
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function deleteChat(id: string) {
    const res = await fetch(`/api/student/chats/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Couldn't delete that chat");
      return;
    }
    setConfirmDeleteId(null);
    setChats((list) => list?.filter((c) => c.id !== id) ?? null);
    if (chat?.id === id) router.push("/learn/chat");
  }

  function toggleDictation() {
    if (recognition.listening) return recognition.stop();
    dictationBaseRef.current = input.trim();
    recognition.start();
  }

  const style = tutorStyle(chat?.tutorKey ?? tutorKey);

  const historyPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 p-3">
        <Button asChild className="flex-1" size="sm">
          <Link href="/learn/chat" onClick={() => setHistoryOpen(false)}>
            <Plus aria-hidden /> New chat
          </Link>
        </Button>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setHistoryOpen(false)} aria-label="Close chat history">
          <X className="size-4" />
        </Button>
      </div>
      <p className="px-4 pb-1 text-xs font-medium text-muted-foreground">Your chats</p>
      <ul className="flex-1 overflow-y-auto px-2 pb-3">
        {chats === null && <li className="px-2 py-2 text-sm text-muted-foreground">Loading…</li>}
        {chats?.length === 0 && <li className="px-2 py-2 text-sm text-muted-foreground">No chats yet — your conversations will be saved here.</li>}
        {chats?.map((c) => (
          <li key={c.id} className="group relative">
            {confirmDeleteId === c.id ? (
              <div className="flex items-center gap-1 rounded-md bg-accent px-2 py-1.5 text-sm">
                <span className="flex-1">Delete this chat?</span>
                <Button size="sm" variant="destructive" className="h-7 px-2" onClick={() => deleteChat(c.id)}>
                  Delete
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setConfirmDeleteId(null)}>
                  Keep
                </Button>
              </div>
            ) : (
              <>
                <Link
                  href={`/learn/chat/${c.id}`}
                  onClick={() => setHistoryOpen(false)}
                  aria-current={chat?.id === c.id ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-md py-2 pl-2 pr-8 text-sm",
                    chat?.id === c.id ? "bg-accent font-medium" : "hover:bg-accent/60"
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tutorStyle(c.tutorKey).color }} aria-hidden />
                  <span className="truncate">{c.title}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(c.id)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted-foreground opacity-0 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                  aria-label={`Delete chat: ${c.title}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-10.5rem)] overflow-hidden rounded-xl border bg-card md:h-[calc(100dvh-6.5rem)]">
      <aside className="hidden w-64 shrink-0 border-r md:block" aria-label="Chat history">
        {historyPanel}
      </aside>
      {historyOpen && (
        <div className="absolute inset-0 z-20 flex md:hidden">
          <aside className="w-72 max-w-[85%] border-r bg-card shadow-lg" aria-label="Chat history">
            {historyPanel}
          </aside>
          <button type="button" className="flex-1 bg-black/30" onClick={() => setHistoryOpen(false)} aria-label="Close chat history" />
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col" aria-label="Conversation">
        <header className="flex items-center gap-2 border-b px-3 py-2.5">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setHistoryOpen(true)} aria-label="Open chat history">
            <History className="size-4" />
          </Button>
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{chat?.title ?? "New chat"}</h1>
          <Badge variant="outline" className="gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: style.color }} aria-hidden />
            {style.label} · {style.strategy}
          </Badge>
        </header>

        <div className="flex-1 overflow-y-auto px-3 py-4 md:px-6">
          {loadingChat ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading conversation…</p>
          ) : messages.length === 0 ? (
            <NewChatIntro tutorKey={tutorKey} onTutorChange={setTutorKey} onPrompt={send} disabled={sending} />
          ) : (
            <div role="log" aria-live="polite" aria-label="Messages" className="mx-auto flex max-w-3xl flex-col gap-4">
              {messages.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                    <span className="sr-only">You said: </span>
                    {m.content}
                  </div>
                ) : (
                  <AssistantMessage key={m.id} chatId={chat!.id} message={m} color={style.color} voiceMode={prefs.voiceMode} />
                )
              )}
              {sending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <span className="flex gap-1" aria-hidden>
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
                    <span className="size-1.5 animate-bounce rounded-full bg-current" />
                  </span>
                  Tutor is thinking…
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <form
          className="border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border bg-background p-2 focus-within:ring-2 focus-within:ring-ring">
            <label htmlFor="chat-input" className="sr-only">
              Message the tutor
            </label>
            <textarea
              id="chat-input"
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder={recognition.listening ? "Listening… speak now" : "Ask about recursion…"}
              className="max-h-[200px] min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
            />
            {recognition.supported && (
              <Button
                type="button"
                size="icon"
                variant={recognition.listening ? "destructive" : "ghost"}
                onClick={toggleDictation}
                aria-pressed={recognition.listening}
                aria-label={recognition.listening ? "Stop voice input" : "Speak your message"}
              >
                {recognition.listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </Button>
            )}
            <Button type="submit" size="icon" disabled={sending || !input.trim()} aria-label="Send message">
              <SendHorizontal className="size-4" />
            </Button>
          </div>
          {recognition.error && <p className="mx-auto mt-1 max-w-3xl text-xs text-destructive">{recognition.error}</p>}
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-[0.7rem] text-muted-foreground">
            Enter to send · Shift+Enter for a new line · AI tutors can make mistakes — check important answers.
          </p>
        </form>
      </section>
    </div>
  );
}

function NewChatIntro({
  tutorKey,
  onTutorChange,
  onPrompt,
  disabled,
}: {
  tutorKey: string;
  onTutorChange: (key: string) => void;
  onPrompt: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 py-6 text-center">
      <div>
        <Sparkles className="mx-auto size-8 text-primary" aria-hidden />
        <h2 className="mt-2 text-xl font-semibold">What would you like to learn today?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Pick how you&apos;d like to be taught, then ask anything about recursion.</p>
      </div>

      <div role="radiogroup" aria-label="Teaching style" className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3">
        {TUTOR_STYLES.map((s) => {
          const selected = s.key === tutorKey;
          return (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onTutorChange(s.key)}
              className={cn(
                "rounded-lg border p-3 text-left transition-colors",
                selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent"
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                {s.label}
                {s.key === "hybrid" && <Badge variant="secondary" className="ml-auto text-[0.65rem]">Recommended</Badge>}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{s.description}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {STARTER_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            onClick={() => onPrompt(p)}
            className="rounded-full border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

function AssistantMessage({
  chatId,
  message,
  color,
  voiceMode,
}: {
  chatId: string;
  message: ClientChatMessage;
  color: string;
  voiceMode: "summary" | "full";
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <article className="max-w-full rounded-2xl rounded-bl-md border bg-background px-4 py-3" style={{ borderLeft: `3px solid ${color}` }}>
      <span className="sr-only">Tutor said: </span>
      {message.switchedToDirect && (
        <Badge variant="secondary" className="mb-2">
          Switched to a direct explanation to help you past this step
        </Badge>
      )}
      <Markdown>{message.content}</Markdown>
      <div className="mt-2 flex flex-wrap items-center gap-1 border-t pt-2">
        <ListenButton
          id={`${message.id}:summary`}
          label={voiceMode === "full" ? "Listen to summary" : "Listen"}
          getText={() => fetchSpokenSummary(chatId, message.id)}
        />
        <ListenButton id={`${message.id}:full`} label="Read it all" getText={() => toSpeakableText(message.content)} />
        <Button type="button" size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs" onClick={copy} aria-label="Copy reply">
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </article>
  );
}
