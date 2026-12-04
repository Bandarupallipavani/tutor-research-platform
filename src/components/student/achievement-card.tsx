import { Lock, Trophy } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Achievement } from "@/lib/student/motivation";

export function AchievementCard({ achievement }: { achievement: Achievement }) {
  const { earned, progress } = achievement;
  return (
    <div className={cn("flex gap-3 rounded-lg border p-3", earned ? "border-primary/40 bg-primary/5" : "opacity-90")}>
      <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", earned ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
        {earned ? <Trophy className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {achievement.title}
          <span className="sr-only">{earned ? " — earned" : " — not earned yet"}</span>
        </p>
        <p className="text-xs text-muted-foreground">{achievement.description}</p>
        {!earned && (
          <div className="mt-1.5 flex items-center gap-2">
            <Progress value={(progress.current / progress.target) * 100} className="h-1.5" aria-label={`${achievement.title} progress`} />
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {progress.current}/{progress.target}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
