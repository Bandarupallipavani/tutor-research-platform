"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Accessibility, GraduationCap, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { TUTOR_STYLES } from "@/lib/student/tutor-styles";
import type { Preferences } from "@/lib/validation/student";
import { ChangePasswordCard } from "@/components/account/change-password-card";
import { usePreferences } from "@/components/student/preferences-provider";
import { useSpeech } from "@/components/student/speech-provider";

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("rounded-lg border p-3 text-left text-sm", value === o.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent")}
        >
          <span className="block font-medium">{o.label}</span>
          {o.hint && <span className="text-xs text-muted-foreground">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

export default function StudentSettingsPage() {
  const { prefs, save } = usePreferences();
  const { speak, stop, speakingId, supported } = useSpeech();
  const [draft, setDraft] = useState<Preferences>(prefs);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => {
      const all = window.speechSynthesis.getVoices();
      // English voices first, since the course content is in English.
      setVoices([...all].sort((a, b) => Number(b.lang.startsWith("en")) - Number(a.lang.startsWith("en")) || a.name.localeCompare(b.name)));
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(prefs);

  async function handleSave() {
    setSaving(true);
    try {
      await save(draft);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save settings");
    } finally {
      setSaving(false);
    }
  }

  function testVoice() {
    if (speakingId === "voice-test") return stop();
    speak(
      "Hi! This is how your tutor will sound. Recursion is when a function calls itself to solve a smaller version of the same problem.",
      "voice-test",
      { speechRate: draft.speechRate, voiceName: draft.voiceName }
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Make the tutor work the way you learn best.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Volume2 className="size-4 text-primary" aria-hidden /> Voice
          </CardTitle>
          <CardDescription>
            Listen to the tutor instead of reading — helpful for students with visual impairments, reading difficulties, or anyone who learns better by
            ear.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {!supported && <p className="text-sm text-destructive">This browser doesn&apos;t support speech. Try Chrome, Edge, or Safari.</p>}

          <label className="flex items-start gap-3">
            <input type="checkbox" className="mt-1 size-4" checked={draft.autoVoice} onChange={(e) => set("autoVoice", e.target.checked)} />
            <span>
              <span className="block text-sm font-medium">Read tutor replies aloud automatically</span>
              <span className="text-xs text-muted-foreground">Quiz feedback is read aloud too.</span>
            </span>
          </label>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">What to read aloud</p>
            <Choice
              name="What to read aloud"
              value={draft.voiceMode}
              onChange={(v) => set("voiceMode", v)}
              options={[
                { value: "summary", label: "Short summary", hint: "2–3 sentences, code described in words" },
                { value: "full", label: "Whole reply", hint: "Everything except code itself" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rate">Speaking speed: {draft.speechRate.toFixed(1)}×</Label>
            <input
              id="rate"
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={draft.speechRate}
              onChange={(e) => set("speechRate", Number(e.target.value))}
              className="w-full max-w-sm accent-[var(--primary)]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="voice">Voice</Label>
            <select
              id="voice"
              value={draft.voiceName ?? ""}
              onChange={(e) => set("voiceName", e.target.value || null)}
              className="h-9 max-w-sm rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Browser default</option>
              {voices.map((v) => (
                <option key={`${v.name}-${v.lang}`} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Voices come from your device. If an admin has set up server voice, it&apos;s used instead.</p>
          </div>

          <Button type="button" variant="outline" size="sm" className="self-start" onClick={testVoice} disabled={!supported}>
            <Volume2 aria-hidden /> {speakingId === "voice-test" ? "Stop" : "Test voice"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Accessibility className="size-4 text-primary" aria-hidden /> Display
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm font-medium">Text size</p>
          <Choice
            name="Text size"
            value={draft.textSize}
            onChange={(v) => set("textSize", v)}
            options={[
              { value: "normal", label: "Normal" },
              { value: "large", label: "Large" },
              { value: "xlarge", label: "Extra large" },
            ]}
          />
          <p className="text-xs text-muted-foreground">Dark mode is in the top bar. The whole app also works with a keyboard and screen readers.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="size-4 text-primary" aria-hidden /> Learning
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="goal">Daily goal (questions per day)</Label>
            <Input
              id="goal"
              type="number"
              min={1}
              max={50}
              value={draft.dailyGoal}
              onChange={(e) => set("dailyGoal", Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
              className="max-w-28"
            />
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Default teaching style for new chats</p>
            <Choice
              name="Default teaching style"
              value={draft.preferredTutor}
              onChange={(v) => set("preferredTutor", v)}
              options={TUTOR_STYLES.map((s) => ({ value: s.key, label: s.label, hint: s.strategy }))}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button onClick={handleSave} disabled={!dirty || saving}>
          {saving ? "Saving…" : "Save settings"}
        </Button>
        {dirty && (
          <Button variant="ghost" onClick={() => setDraft(prefs)}>
            Discard changes
          </Button>
        )}
      </div>

      <ChangePasswordCard />
    </div>
  );
}
