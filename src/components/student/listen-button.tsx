"use client";

import { useState } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSpeech } from "./speech-provider";

/**
 * `getText` may be async (e.g. fetching a spoken summary), so the button shows
 * a loading state while the text is prepared, then "Stop" while it plays.
 */
export function ListenButton({
  id,
  getText,
  label = "Listen",
  variant = "ghost",
}: {
  id: string;
  getText: () => string | Promise<string>;
  label?: string;
  variant?: "ghost" | "outline" | "secondary";
}) {
  const { speak, stop, speakingId, supported } = useSpeech();
  const [preparing, setPreparing] = useState(false);
  if (!supported) return null;

  const playing = speakingId === id;

  async function handleClick() {
    if (playing) return stop();
    setPreparing(true);
    try {
      const text = await getText();
      setPreparing(false);
      await speak(text, id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't play audio");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={handleClick}
      aria-pressed={playing}
      aria-label={playing ? `Stop: ${label}` : label}
      className="h-7 gap-1.5 px-2 text-xs"
    >
      {preparing ? <Loader2 className="animate-spin" /> : playing ? <Square /> : <Volume2 />}
      {playing ? "Stop" : label}
    </Button>
  );
}
