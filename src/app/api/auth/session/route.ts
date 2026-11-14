import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { apiError } from "@/lib/api/handler";

export async function GET() {
  try {
    const session = await getSession();
    return NextResponse.json({ session });
  } catch (error) {
    return apiError(error);
  }
}
