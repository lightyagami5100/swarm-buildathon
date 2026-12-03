"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  FlaskConical,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { FixRecommendation, PriorityLevel } from "@/types/swarm";

interface FixCardProps {
  fix: FixRecommendation;
  rank: number;
  targetUrl?: string;
  onTestWhatIf?: (suggestedFix: string) => void;
  isSimulating?: boolean;
}

const PRIORITY_STYLE: Record<PriorityLevel, string> = {
  HIGH: "bg-appleRed/15 text-appleRed ring-1 ring-appleRed/25",
  MEDIUM: "bg-appleOrange/15 text-appleOrange ring-1 ring-appleOrange/25",
  LOW: "bg-appleBlue/15 text-appleBlue ring-1 ring-appleBlue/25",
};

export function FixCard({
  fix,
  rank,
  targetUrl,
  onTestWhatIf,
  isSimulating,
}: FixCardProps) {
  const [tab, setTab] = useState<"diff" | "code">("diff");
  const [copiedMode, setCopiedMode] = useState<"none" | "copy" | "prompt">("none");

  const copyText = async (text: string, mode: "copy" | "prompt") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode("none"), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const aiCodingPrompt = [
    `Update ${targetUrl || "our landing page"} to resolve a ${fix.priority} conversion blocker (${fix.area}).`,
    `Problem observed by ${fix.affected_personas_count} synthetic buyers: ${fix.issue_summary}`,
    `Replace current copy/UI: "${fix.before_example}"`,
    `With recommended copy/UI: "${fix.after_suggestion}"`,
    fix.code_snippet ? `Reference snippet:\n${fix.code_snippet}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return (
    <div className="liquid-glass flex flex-col justify-between rounded-[22px] p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-labelTertiary">0{rank}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLE[fix.priority]}`}
            >
              {fix.priority}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {fix.estimated_lift_pct && (
              <span className="inline-flex items-center gap-1 rounded-full bg-appleGreen/15 px-2.5 py-0.5 text-[11px] font-semibold text-appleGreen ring-1 ring-appleGreen/25 tabular-nums">
                <Sparkles className="h-3 w-3" />+{fix.estimated_lift_pct}% est.
              </span>
            )}
            <span className="text-[11px] text-labelSecondary tabular-nums">
              {fix.affected_personas_count} impacted
            </span>
          </div>
        </div>

        <h4 className="mt-3 text-[16px] font-semibold tracking-tight text-label">{fix.area}</h4>
        <p className="mt-1.5 text-[13px] leading-relaxed text-labelSecondary">
          {fix.issue_summary}
        </p>

        {fix.code_snippet && (
          <div className="no-print liquid-inset mt-3 inline-flex rounded-[10px] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab("diff")}
              className={`rounded-[8px] px-2.5 py-1 font-medium transition ${
                tab === "diff" ? "bg-surface/90 text-label shadow-sm" : "text-labelSecondary"
              }`}
            >
              Before / After
            </button>
            <button
              type="button"
              onClick={() => setTab("code")}
              className={`inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 font-medium transition ${
                tab === "code" ? "bg-surface/90 text-label shadow-sm" : "text-labelSecondary"
              }`}
            >
              <Code2 className="h-3 w-3 text-appleBlue" />
              JSX Patch
            </button>
          </div>
        )}

        {tab === "code" && fix.code_snippet ? (
          <div className="liquid-inset mt-3 rounded-[14px] p-3">
            <div className="flex items-center justify-between pb-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-labelTertiary">
                Tailwind JSX Snippet
              </span>
              <button
                type="button"
                onClick={() => copyText(fix.code_snippet || "", "copy")}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-appleBlue hover:underline"
              >
                {copiedMode === "copy" ? (
                  <Check className="h-3 w-3 text-appleGreen" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedMode === "copy" ? "Copied" : "Copy JSX"}
              </button>
            </div>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-labelSecondary">
              <code>{fix.code_snippet}</code>
            </pre>
          </div>
        ) : (
          <div className="mt-3.5 space-y-2.5">
            <div className="rounded-[14px] border border-appleRed/25 bg-appleRed/10 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-appleRed">
                Before
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-labelSecondary">
                {fix.before_example}
              </p>
            </div>
            <div className="rounded-[14px] border border-appleGreen/25 bg-appleGreen/10 p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-appleGreen">
                  After (Recommended)
                </span>
                <button
                  type="button"
                  onClick={() => copyText(fix.after_suggestion, "copy")}
                  className="no-print inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-labelSecondary transition hover:bg-elevated/70 hover:text-label"
                  title="Copy suggested rewrite"
                >
                  {copiedMode === "copy" ? (
                    <Check className="h-3 w-3 text-appleGreen" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedMode === "copy" ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-label">
                {fix.after_suggestion}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="no-print mt-4 space-y-2">
        <button
          type="button"
          onClick={() => copyText(aiCodingPrompt, "prompt")}
          className="liquid-inset inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-label transition hover:border-appleIndigo/40"
        >
          {copiedMode === "prompt" ? (
            <Check className="h-3.5 w-3.5 text-appleGreen" />
          ) : (
            <Terminal className="h-3.5 w-3.5 text-appleIndigo" />
          )}
          {copiedMode === "prompt" ? "AI Fix Prompt Copied" : "Copy AI Coding Prompt"}
        </button>

        {onTestWhatIf && (
          <button
            type="button"
            disabled={isSimulating}
            onClick={() => onTestWhatIf(fix.after_suggestion)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-appleBlue/15 px-4 py-2 text-xs font-semibold text-appleBlue ring-1 ring-appleBlue/25 transition hover:bg-appleBlue/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Test This Fix (What-If)
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
