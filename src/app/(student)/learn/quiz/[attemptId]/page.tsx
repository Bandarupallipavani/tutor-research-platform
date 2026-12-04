import { QuizRunner } from "@/components/student/quiz-runner";

export default async function QuizAttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  return <QuizRunner key={attemptId} attemptId={attemptId} />;
}
