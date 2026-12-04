"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Preferences } from "@/lib/validation/student";

interface PreferencesContextValue {
  prefs: Preferences;
  save: (next: Preferences) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const TEXT_SIZES: Record<Preferences["textSize"], string> = { normal: "", large: "112.5%", xlarge: "125%" };

export function PreferencesProvider({ initial, children }: { initial: Preferences; children: React.ReactNode }) {
  const [prefs, setPrefs] = useState(initial);

  // Every size in the UI is rem-based, so scaling the root font size enlarges the whole student app at once.
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = TEXT_SIZES[prefs.textSize];
    return () => {
      root.style.fontSize = "";
    };
  }, [prefs.textSize]);

  const save = useCallback(async (next: Preferences) => {
    const res = await fetch("/api/student/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "Couldn't save your settings");
    setPrefs(body.preferences);
  }, []);

  return <PreferencesContext.Provider value={{ prefs, save }}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used inside PreferencesProvider");
  return ctx;
}
