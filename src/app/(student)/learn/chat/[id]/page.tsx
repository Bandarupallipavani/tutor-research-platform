import { ChatWorkspace } from "@/components/student/chat-workspace";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatWorkspace key={id} chatId={id} />;
}
