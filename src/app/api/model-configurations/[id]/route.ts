import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { updateModelConfigSchema } from "@/lib/validation/model-config";
import { logAudit } from "@/server/services/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("ADMIN");
    const { id } = await params;
    const input = updateModelConfigSchema.parse(await req.json());

    const modelConfig = await prisma.modelConfiguration.update({
      where: { id },
      data: { isActive: input.isActive },
    });

    await logAudit({
      userId: session.userId,
      action: input.isActive ? "MODEL_CONFIG_ACTIVATED" : "MODEL_CONFIG_DEACTIVATED",
      entityType: "ModelConfiguration",
      entityId: id,
    });

    return NextResponse.json({ modelConfig });
  } catch (error) {
    return apiError(error);
  }
}
