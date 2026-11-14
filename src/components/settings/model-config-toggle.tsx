"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";

export function ModelConfigToggle({ id, isActive, canEdit }: { id: string; isActive: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (!canEdit) return;
    setPending(true);
    try {
      const res = await fetch(`/api/model-configurations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Failed to update");
      toast.success(`Model ${!isActive ? "activated" : "deactivated"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={pending || !canEdit} className={canEdit ? "cursor-pointer" : "cursor-default"}>
      <Badge variant={isActive ? "success" : "outline"}>{isActive ? "Active" : "Inactive"}</Badge>
    </button>
  );
}
