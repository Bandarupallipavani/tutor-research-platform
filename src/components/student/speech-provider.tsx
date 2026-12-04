"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { chunkForSpeech } from "@/lib/speech/text";
import { usePreferences } from "./preferences-provider";

interface VoiceSettings {
  speechRate: number;
  voiceName: string | null;
}

interface SpeechContextValue {
  /** Speaks `text`; `id` identifies what's playing so the right button shows "Stop". `voice` overrides the saved settings (e.g. to preview unsaved ones). */
  speak: (text: string, id: string, voice?: VoiceSettings) => Promise<void>;
  stop: () => void;
  speakingId: string | null;
  supported: boolean;
}

const SpeechContext = createContext<SpeechContextValue | null>(null);

const noopSubscribe = () => () => {};

export function SpeechProvider({ children }: { children: React.ReactNode }) {
  const { prefs } = usePreferences();
  const pathname = usePathname();
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  // Browser capability, read hydration-safely: false on the server, the real value on the client.
  const supported = useSyncExternalStore(noopSubscribe, () => "speechSynthesis" in window, () => false);
  const tokenRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finishAudioRef = useRef<(() => void) | null>(null);
  const serverTtsRef = useRef<boolean | null>(null);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    audioRef.current?.pause();
    audioRef.current = null;
    finishAudioRef.current?.();
    finishAudioRef.current = null;
    setSpeakingId(null);
  }, []);

  // Moving to another page changes what the student is looking at, so stop talking about the old one.
  useEffect(() => stop, [pathname, stop]);

  const speakWithBrowser = useCallback(
    (text: string, token: number, settings: VoiceSettings) =>
      new Promise<void>((resolve) => {
        const synth = window.speechSynthesis;
        const voice = settings.voiceName ? synth.getVoices().find((v) => v.name === settings.voiceName) : undefined;
        const chunks = chunkForSpeech(text);
        let index = 0;
        const next = () => {
          if (token !== tokenRef.current || index >= chunks.length) return resolve();
          const utterance = new SpeechSynthesisUtterance(chunks[index++]);
          utterance.rate = settings.speechRate;
          if (voice) utterance.voice = voice;
          utterance.onend = next;
          utterance.onerror = () => resolve();
          synth.speak(utterance);
        };
        next();
      }),
    []
  );

  const speakWithServer = useCallback(
    async (text: string, token: number, settings: VoiceSettings) => {
      for (const chunk of chunkForSpeech(text, 1400)) {
        if (token !== tokenRef.current) return;
        const res = await fetch("/api/student/speech/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: chunk }),
        });
        if (!res.ok) throw new Error("Server voice unavailable");
        const url = URL.createObjectURL(await res.blob());
        try {
          await new Promise<void>((resolve, reject) => {
            const audio = new Audio(url);
            audio.playbackRate = settings.speechRate;
            audioRef.current = audio;
            finishAudioRef.current = resolve;
            audio.onended = () => resolve();
            audio.onerror = () => reject(new Error("Audio playback failed"));
            audio.play().catch(reject);
          });
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    },
    []
  );

  const speak = useCallback(
    async (text: string, id: string, voice?: VoiceSettings) => {
      stop();
      const token = tokenRef.current;
      const settings = voice ?? { speechRate: prefs.speechRate, voiceName: prefs.voiceName };
      setSpeakingId(id);
      try {
        if (serverTtsRef.current === null) {
          serverTtsRef.current = await fetch("/api/student/speech/tts")
            .then((r) => (r.ok ? r.json() : { serverTts: false }))
            .then((j) => !!j.serverTts)
            .catch(() => false);
        }
        if (serverTtsRef.current) {
          try {
            await speakWithServer(text, token, settings);
          } catch {
            if (token === tokenRef.current && "speechSynthesis" in window) await speakWithBrowser(text, token, settings);
          }
        } else if ("speechSynthesis" in window) {
          await speakWithBrowser(text, token, settings);
        }
      } finally {
        if (token === tokenRef.current) setSpeakingId(null);
      }
    },
    [stop, speakWithBrowser, speakWithServer, prefs.speechRate, prefs.voiceName]
  );

  return <SpeechContext.Provider value={{ speak, stop, speakingId, supported }}>{children}</SpeechContext.Provider>;
}

export function useSpeech(): SpeechContextValue {
  const ctx = useContext(SpeechContext);
  if (!ctx) throw new Error("useSpeech must be used inside SpeechProvider");
  return ctx;
}
