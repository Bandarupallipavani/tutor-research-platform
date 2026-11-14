import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";
import { getExperimentExportRows, rowsToCsv } from "@/server/services/experiments/export-rows";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("RESEARCHER", "ADMIN");
    const { id } = await params;
    const format = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "json";

    const rows = await getExperimentExportRows(id);

    if (format === "csv") {
      const csv = rowsToCsv(rows);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="experiment-${id}.csv"`,
        },
      });
    }

    return new NextResponse(JSON.stringify({ experimentId: id, runs: rows }, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="experiment-${id}.json"`,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
