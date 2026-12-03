import { NextResponse } from "next/server";
import { getReportStandalone } from "@/lib/standalone/reportStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = getReportStandalone(id);
  if (!report) {
    return NextResponse.json({ detail: "Report not found." }, { status: 404 });
  }
  return NextResponse.json(report);
}

