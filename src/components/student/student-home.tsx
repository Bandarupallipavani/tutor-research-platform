"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, Flame, MessageCircle, Target, Volume2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { CorrectPerDayChart } from "./charts/progress-charts";
import { AchievementCard } from "./achievement-card";
import { useStudentProgress } from "./use-progress";
import { usePreferences } from "./preferences-provider";

const noopSubscribe = () => () => {};

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function StudentHome({ name }: { name: string }) {
  const { data, error } = useStudentProgress();
  const { prefs } = usePreferences();
  // Uses the student's clock (not the server's): a neutral greeting during server render, the real one on the client.
  const greeting = useSyncExternalStore(noopSubscribe, () => greetingFor(new Date().getHours()), () => "Welcome back");
  const firstName = name.split(/\s+/)[0];

  const nextAchievement = data?.achievements
    .filter((a) => !a.earned)
    .sort((a, b) => b.progress.current / b.progress.target - a.progress.current / a.progress.target)[0];
  const goalPct = data ? Math.min(100, (data.today.answered / data.today.goal) * 100) : 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">
          {greeting}, {firstName}!
        </h1>
        <p className="text-muted-foreground">Ready to get better at recursion today?</p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="size-4 text-primary" aria-hidden /> Today&apos;s goal
            </CardTitle>
            <CardDescription>{data ? data.today.message : "Loading…"}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Progress value={goalPct} aria-label="Daily goal progress" />
              <span className="shrink-0 text-sm tabular-nums">
                {data?.today.answered ?? 0}/{data?.today.goal ?? prefs.dailyGoal}
              </span>
            </div>
            <Button asChild className="self-start">
              <Link href="/learn/quiz">
                Practice now <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="items-center justify-center gap-1 text-center">
          <Flame className="size-8 text-primary" aria-hidden />
          <p className="text-3xl font-semibold">{data?.streakDays ?? 0}</p>
          <p className="text-sm text-muted-foreground">
            {data?.streakDays ? `day${data.streakDays === 1 ? "" : "s"} in a row — keep it going!` : "Start a learning streak today"}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <QuickAction href="/learn/chat" icon={MessageCircle} title="Ask the tutor" text="Chat about any recursion question." />
        {data?.lastChat && (
          <QuickAction href={`/learn/chat/${data.lastChat.id}`} icon={MessageCircle} title="Continue chatting" text={data.lastChat.title} />
        )}
        <QuickAction href="/learn/quiz" icon={ClipboardCheck} title="Take a quiz" text="Instant feedback on every answer." />
        <QuickAction href="/learn/topics" icon={BookOpen} title="Explore topics" text="20 lessons you can read or listen to." />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Correct answers this week</CardTitle>
            <CardDescription>
              {data && data.totals.correct > 0 ? `${data.totals.correct} correct answers so far — nice!` : "Your correct answers will show up here."}
            </CardDescription>
          </CardHeader>
          <CardContent>{data && <CorrectPerDayChart data={data.dailyActivity.slice(-7)} height={170} />}</CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Next achievement</CardTitle>
            <CardDescription>
              {data ? `${data.achievements.filter((a) => a.earned).length} of ${data.achievements.length} earned` : "Loading…"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {nextAchievement ? <AchievementCard achievement={nextAchievement} /> : data && <p className="text-sm">You&apos;ve earned every achievement. Amazing work!</p>}
            <Button asChild variant="outline" size="sm" className="self-start">
              <Link href="/learn/progress">See all my progress</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {!prefs.autoVoice && (
        <Card className="flex-row items-center gap-3 p-4">
          <Volume2 className="size-5 shrink-0 text-primary" aria-hidden />
          <p className="flex-1 text-sm">
            Prefer listening to reading? Turn on <strong>auto-read</strong> and the tutor will speak a short summary of every reply.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/learn/settings">Voice settings</Link>
          </Button>
        </Card>
      )}
    </div>
  );
}

function QuickAction({ href, icon: Icon, title, text }: { href: string; icon: typeof MessageCircle; title: string; text: string }) {
  return (
    <Link href={href} className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/40">
      <Icon className="size-5 text-primary" aria-hidden />
      <p className="mt-2 text-sm font-semibold">{title}</p>
      <p className="truncate text-xs text-muted-foreground">{text}</p>
    </Link>
  );
}
