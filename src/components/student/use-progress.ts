"use client";

import { useEffect, useState } from "react";
import type { StudentProgress } from "@/server/services/student/progress";

async function fetchProgress(): Promise<StudentProgress> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const res = await fetch(`/api/student/progress?tz=${encodeURIComponent(tz)}`);
  if (!res.ok) throw new Error("Couldn't load your progress. Please refresh.");
  return res.json();
}

export function useStudentProgress() {
  const [data, setData] = useState<StudentProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProgress().then(
      (progress) => !cancelled && setData(progress),
      (err: Error) => !cancelled && setError(err.message)
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, error };
}
