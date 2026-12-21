import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guard";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    const session = await getCurrentUser();
    return NextResponse.json({ session });
  } catch (error) {
    return apiError(error);
  }
}
