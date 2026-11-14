import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireSession } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    await requireSession();
    const modelConfigurations = await prisma.modelConfiguration.findMany({
      where: { isActive: true },
      orderBy: [{ provider: "asc" }, { modelName: "asc" }],
    });
    return NextResponse.json({ modelConfigurations });
  } catch (error) {
    return apiError(error);
  }
}
