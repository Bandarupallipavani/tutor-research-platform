"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PracticeExercise({ prompt, solutionHint }: { prompt: string; solutionHint: string }) {
  const [showHint, setShowHint] = useState(false);

  return (
    <li className="rounded-md border p-3">
      <p className="text-sm">{prompt}</p>
      {showHint ? (
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Hint: </span>
          {solutionHint}
        </p>
      ) : (
        <Button size="sm" variant="ghost" className="mt-2 h-7 px-2 text-xs" onClick={() => setShowHint(true)}>
          Show hint
        </Button>
      )}
    </li>
  );
}
