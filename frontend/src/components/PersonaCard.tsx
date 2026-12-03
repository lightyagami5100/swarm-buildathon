"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  Monitor,
  Smartphone,
  XCircle,
} from "lucide-react";
import type { BounceStage, PersonaTrace } from "@/types/swarm";

interface PersonaCardProps {
  trace: PersonaTrace;
  index: number;
  onInterview?: (trace: PersonaTrace) => void;
}

const STAGE_LABEL: Record<BounceStage, string> = {
  hero: "Hero",
  navigation_trust: "Trust & Nav",
  pricing_cta: "Pricing / CTA",
};

export function PersonaCard({ trace, index, onInterview }: PersonaCardProps) {
  const isConverted = trace.status === "CONVERTED";
  const bounceLabel = trace.bounce_stage ? STAGE_LABEL[trace.bounce_stage] : "Drop-off";

  return (
    <article
      style={{ animationDelay: `${Math.min(index * 40, 260)}ms` }}
      className="liquid-glass animate-slideUpFade rounded-[20px] p-4 transition duration-200 hover:border-appleBlue/40"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-label">
              {trace.persona_name}
            </h3>
            <span className="liquid-inset inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-labelSecondary">
              {trace.device === "mobile" ? (
                <Smartphone className="h-3 w-3 text-appleBlue" />
              ) : (
                <Monitor className="h-3 w-3 text-appleBlue" />
              )}
              {trace.device}
            </span>
            {trace.patience && (
              <span className="liquid-inset rounded-full px-2.5 py-0.5 text-[11px] text-labelTertiary">
                {trace.patience} patience
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[13px] text-labelSecondary">{trace.persona_role}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="liquid-inset rounded-full px-2.5 py-0.5 font-mono text-[11px] text-labelSecondary tabular-nums">
            {trace.sentiment_score}/10
          </span>
          {isConverted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-appleGreen/15 px-2.5 py-1 text-[11px] font-semibold text-appleGreen ring-1 ring-appleGreen/25">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Converted
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-appleRed/15 px-2.5 py-1 text-[11px] font-semibold text-appleRed ring-1 ring-appleRed/25">
              <XCircle className="h-3.5 w-3.5" />
              Bounced · {bounceLabel}
            </span>
          )}
        </div>
      </div>

      <blockquote className="mt-3 text-[14px] leading-relaxed text-label">
        &ldquo;{trace.raw_thought}&rdquo;
      </blockquote>

      <div className="liquid-inset mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-[12px]">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <AlertCircle
            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
              isConverted ? "text-appleOrange" : "text-appleRed"
            }`}
          />
          <p className="leading-snug text-labelSecondary">
            <span className="font-semibold text-label">Friction: </span>
            {trace.friction_point}
          </p>
        </div>

        {onInterview && (
          <button
            type="button"
            onClick={() => onInterview(trace)}
            className="no-print inline-flex shrink-0 items-center gap-1.5 rounded-full bg-appleBlue/12 px-3 py-1 text-[11px] font-semibold text-appleBlue ring-1 ring-appleBlue/25 transition hover:bg-appleBlue/20"
          >
            <MessageSquare className="h-3 w-3" />
            Interview Persona
          </button>
        )}
      </div>
    </article>
  );
}
