"use client";

import React, { useMemo, useState } from "react";
import { DollarSign, TrendingUp } from "lucide-react";
import type { FixRecommendation } from "@/types/swarm";

interface RevenueLiftCalculatorProps {
  currentCvr: number;
  recommendations: FixRecommendation[];
}

export function RevenueLiftCalculator({
  currentCvr,
  recommendations,
}: RevenueLiftCalculatorProps) {
  const [monthlyVisitors, setMonthlyVisitors] = useState(10000);
  const [dealValue, setDealValue] = useState(49);

  const metrics = useMemo(() => {
    const rawLift = recommendations.reduce(
      (acc, r) => acc + (r.estimated_lift_pct ?? 8) * 0.55,
      0
    );
    const projectedCvr = Math.min(92, Math.round((currentCvr + rawLift) * 10) / 10);
    const currentCustomers = Math.round(monthlyVisitors * (currentCvr / 100));
    const projectedCustomers = Math.round(monthlyVisitors * (projectedCvr / 100));
    const currentRev = currentCustomers * dealValue;
    const projectedRev = projectedCustomers * dealValue;
    const monthlyDelta = Math.max(0, projectedRev - currentRev);
    return {
      projectedCvr,
      currentRev,
      projectedRev,
      monthlyDelta,
      annualDelta: monthlyDelta * 12,
      extraCustomers: Math.max(0, projectedCustomers - currentCustomers),
    };
  }, [currentCvr, recommendations, monthlyVisitors, dealValue]);

  return (
    <div className="liquid-inset rounded-[20px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-appleGreen/15 text-appleGreen">
            <DollarSign className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-label">
              Revenue Impact Simulator
            </h3>
            <p className="text-xs text-labelSecondary">
              Model monthly upside from resolving the top friction clusters
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-appleGreen/15 px-3.5 py-1.5 text-xs font-semibold text-appleGreen ring-1 ring-appleGreen/25 tabular-nums">
          <TrendingUp className="h-3.5 w-3.5" />
          +${metrics.monthlyDelta.toLocaleString()}/mo (+$
          {metrics.annualDelta.toLocaleString()}/yr)
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="space-y-3 md:col-span-7">
          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-labelSecondary">Monthly Visitors</span>
              <span className="font-mono font-semibold text-label tabular-nums">
                {monthlyVisitors.toLocaleString()} / mo
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={100000}
              step={1000}
              value={monthlyVisitors}
              onChange={(e) => setMonthlyVisitors(Number(e.target.value))}
              aria-label="Monthly visitors"
              style={{ accentColor: "rgb(var(--tint-primary))" }}
              className="mt-1.5 h-1.5 w-full cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-labelSecondary">
                Avg. Order / Plan Value (USD)
              </span>
              <span className="font-mono font-semibold text-label tabular-nums">
                ${dealValue}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={500}
              step={5}
              value={dealValue}
              onChange={(e) => setDealValue(Number(e.target.value))}
              aria-label="Average order or plan value"
              style={{ accentColor: "rgb(var(--tint-primary))" }}
              className="mt-1.5 h-1.5 w-full cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:col-span-5">
          <div className="liquid-glass rounded-[16px] p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-labelTertiary">
              Current Run Rate
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight text-label tabular-nums">
              ${metrics.currentRev.toLocaleString()}
              <span className="text-[11px] font-normal text-labelTertiary">/mo</span>
            </div>
            <div className="mt-0.5 text-[11px] text-labelSecondary tabular-nums">
              at {currentCvr}% CVR
            </div>
          </div>

          <div className="liquid-glass rounded-[16px] border border-appleGreen/30 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-appleGreen">
              Projected w/ Fixes
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight text-appleGreen tabular-nums">
              ${metrics.projectedRev.toLocaleString()}
              <span className="text-[11px] font-normal opacity-80">/mo</span>
            </div>
            <div className="mt-0.5 text-[11px] text-labelSecondary tabular-nums">
              ~{metrics.projectedCvr}% CVR (+{metrics.extraCustomers} conv.)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
