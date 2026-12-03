"use client";

import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FunnelCounts } from "@/types/swarm";

interface FunnelChartProps {
  counts: FunnelCounts;
  totalTarget?: number;
}

const STAGE_TOKENS = [
  "#CBB8F3",
  "#9B8AE0",
  "#E69D6C",
  "#53B98E",
];

export function FunnelChart({ counts, totalTarget = 10 }: FunnelChartProps) {
  const denom = Math.max(counts.landed, 1);
  const displayTarget = counts.landed || totalTarget;
  const stages = [
    {
      key: "landed",
      label: "Landed",
      value: counts.landed,
      drop: 0,
      color: STAGE_TOKENS[0],
    },
    {
      key: "passed_hero",
      label: "Hero",
      value: counts.passed_hero,
      drop: Math.max(0, counts.landed - counts.passed_hero),
      color: STAGE_TOKENS[1],
    },
    {
      key: "passed_trust",
      label: "Trust",
      value: counts.passed_trust,
      drop: Math.max(0, counts.passed_hero - counts.passed_trust),
      color: STAGE_TOKENS[2],
    },
    {
      key: "converted",
      label: "Converted",
      value: counts.converted,
      drop: Math.max(0, counts.passed_trust - counts.converted),
      color: STAGE_TOKENS[3],
    },
  ];

  const retentionPct =
    counts.landed > 0 ? Math.round((counts.converted / counts.landed) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {stages.map((stage) => {
          const widthPct =
            counts.landed > 0 ? Math.max(6, Math.round((stage.value / denom) * 100)) : 0;
          return (
            <div key={stage.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stage.color }}
                  />
                  <span className="font-medium text-label">{stage.label}</span>
                  {stage.drop > 0 && (
                    <span className="rounded-full bg-appleRed/15 px-2 py-0.5 text-[11px] font-semibold text-appleRed tabular-nums">
                      -{stage.drop} bounced
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs font-semibold text-labelSecondary tabular-nums">
                  {stage.value}/{displayTarget}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated/80">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: stage.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="liquid-inset relative h-40 w-full rounded-[20px] p-3">
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-labelTertiary">
            Statistic
          </span>
          <span className="rounded-full bg-bento-lavender-bg px-2.5 py-0.5 text-[10px] font-bold text-[#191626] tabular-nums"
            style={{ background: "var(--bento-lavender-bg)", color: "var(--bento-lavender-ink)" }}>
            {retentionPct}% retained
          </span>
        </div>
        <div className="h-[116px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stages} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
              <XAxis
                dataKey="label"
                tick={{ fill: "rgb(var(--label-secondary))", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, Math.max(displayTarget, 10)]}
                allowDecimals={false}
                tick={{ fill: "rgb(var(--label-tertiary))", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(128, 128, 128, 0.08)" }}
                contentStyle={{
                  backgroundColor: "rgb(var(--bg-surface))",
                  borderColor: "var(--separator)",
                  borderRadius: "16px",
                  fontSize: "12px",
                  color: "rgb(var(--label-primary))",
                  boxShadow: "var(--glass-shadow-strong)",
                }}
                formatter={(value: number) => [`${value} personas`, "Retained"]}
              />
              <Bar dataKey="value" radius={[10, 10, 10, 10]} maxBarSize={28}>
                {stages.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
