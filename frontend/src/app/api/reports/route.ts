import { NextResponse } from "next/server";
import { listReportsStandalone } from "@/lib/standalone/reportStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(listReportsStandalone(10));
}

