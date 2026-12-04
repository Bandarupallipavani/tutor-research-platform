export interface ClientChat {
  id: string;
  title: string;
  tutorKey: string;
  topicSlug: string | null;
  updatedAt?: string;
}

export interface ClientChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  switchedToDirect?: boolean;
  pending?: boolean;
}

// Hands a just-created chat to the page it navigates to, so opening it doesn't refetch or flash a loading state.
const justCreated = new Map<string, { chat: ClientChat; messages: ClientChatMessage[]; autoSpeakId?: string }>();

export function takeJustCreatedChat(id: string) {
  const entry = justCreated.get(id);
  justCreated.delete(id);
  return entry;
}

export async function createChatWithMessage(payload: { tutorKey: string; topicSlug?: string; message: string }): Promise<ClientChat> {
  const res = await fetch("/api/student/chats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Couldn't start the chat");
  const messages: ClientChatMessage[] = body.messages;
  justCreated.set(body.chat.id, {
    chat: body.chat,
    messages,
    autoSpeakId: messages.find((m) => m.role === "assistant")?.id,
  });
  return body.chat;
}

export async function fetchSpokenSummary(chatId: string, messageId: string): Promise<string> {
  const res = await fetch(`/api/student/chats/${chatId}/messages/${messageId}/summary`, { method: "POST" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Couldn't prepare the audio summary");
  return body.summary;
}
