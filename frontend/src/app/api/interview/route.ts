import { NextResponse } from "next/server";
import type { InterviewRequest } from "@/types/swarm";
import { interviewPersonaStandalone } from "@/lib/standalone/swarmEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(request: Request) {
  let body: InterviewRequest;
  try {
    body = (await request.json()) as InterviewRequest;
  } catch {
    return NextResponse.json({ detail: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.question?.trim() || !body.persona_name?.trim()) {
    return NextResponse.json(
      { detail: "Missing required persona_name or question." },
      { status: 400 }
    );
  }

  const result = await interviewPersonaStandalone(body);
  return NextResponse.json(result);
}

