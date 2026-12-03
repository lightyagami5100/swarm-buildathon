"use client";

import React from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import type { DiagnosticScores } from "@/types/swarm";

interface DiagnosticScorecardProps {
  scores: DiagnosticScores;
}

function gradeBadgeStyle(grade: string): string {
  if (grade.startsWith("A")) return "bg-appleGreen/15 text-appleGreen ring-1 ring-appleGreen/30";
  if (grade === "B") return "bg-appleBlue/15 text-appleBlue ring-1 ring-appleBlue/30";
  if (grade === "C") return "bg-appleOrange/15 text-appleOrange ring-1 ring-appleOrange/30";
  return "bg-appleRed/15 text-appleRed ring-1 ring-appleRed/30";
}

function barColor(score: number): string {
  if (score >= 78) return "rgb(var(--tint-green))";
  if (score >= 58) return "rgb(var(--tint-primary))";
  if (score >= 42) return "rgb(var(--tint-orange))";
  return "rgb(var(--tint-red))";
}

export function DiagnosticScorecard({ scores }: DiagnosticScorecardProps) {
  const axes = [
    { label: "Clarity", value: scores.clarity },
    { label: "Trust", value: scores.trust },
    { label: "Pricing", value: scores.pricing_cta },
    { label: "Mobile", value: scores.mobile_ux },
    { label: "Speed", value: scores.speed_vitals },
  ];

  return (
    <div className="liquid-glass rounded-[22px] p-5">
      <div className="flex items-center justify-between border-b border-separator pb-3.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-labelSecondary">
            5-Axis UX Scorecard
          </h2>
          <p className="mt-0.5 text-xs text-labelTertiary">
            Deterministic telemetry &amp; swarm retention audit
          </p>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-[14px] text-base font-bold tabular-nums ${gradeBadgeStyle(
            scores.overall_grade
          )}`}
          title="Overall UX Audit Grade"
        >
          {scores.overall_grade}
        </div>
      </div>

      <div className="mt-3 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="52%" outerRadius="72%" data={axes}>
            <PolarGrid stroke="var(--separator)" />
            <PolarAngleAxis
              dataKey="label"
              tick={{ fill: "rgb(var(--label-secondary))", fontSize: 11 }}
            />
            <Radar
              name="Score"
              dataKey="value"
              stroke="rgb(var(--tint-primary))"
              fill="rgb(var(--tint-primary))"
              fillOpacity={0.24}
              strokeWidth={2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 space-y-2.5">
        {axes.map((axis) => (
          <div key={axis.label} className="flex items-center gap-3 text-xs">
            <span className="w-14 font-medium text-labelSecondary">{axis.label}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated/80">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${axis.value}%`,
                  backgroundColor: barColor(axis.value),
                }}
              />
            </div>
            <span className="w-8 text-right font-mono text-[11px] font-semibold text-label tabular-nums">
              {axis.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
