"use client";

import { useState } from "react";
import { toast } from "sonner";

const ROLES = ["STUDENT", "RESEARCHER", "TEACHER", "VIEWER", "ADMIN"] as const;

export function UserRoleSelect({ userId, name, role, disabled }: { userId: string; name: string; role: string; disabled: boolean }) {
  const [value, setValue] = useState(role);
  const [saving, setSaving] = useState(false);

  async function change(next: string) {
    const previous = value;
    setValue(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Couldn't change the role");
      toast.success(`${name} is now ${next.toLowerCase()}`);
    } catch (err) {
      setValue(previous);
      toast.error(err instanceof Error ? err.message : "Couldn't change the role");
    } finally {
      setSaving(false);
    }
  }

  return (
    <select
      aria-label={`Role for ${name}`}
      value={value}
      disabled={disabled || saving}
      onChange={(e) => change(e.target.value)}
      className="h-8 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {r}
        </option>
      ))}
    </select>
  );
}
