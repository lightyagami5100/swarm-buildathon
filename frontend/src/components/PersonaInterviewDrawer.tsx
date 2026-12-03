"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  MessageSquare,
  Monitor,
  Send,
  Smartphone,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { askPersonaInterview } from "@/lib/api";
import type { InterviewMessage, PersonaTrace } from "@/types/swarm";

interface PersonaInterviewDrawerProps {
  trace: PersonaTrace | null;
  targetUrl: string;
  pageTitle?: string;
  h1Headings?: string[];
  ctas?: string[];
  pricingSnippets?: string[];
  demoMode?: boolean;
  onClose: () => void;
  onTestWhatIf?: (unlockRewrite: string) => void;
}

const SUGGESTED_QUESTIONS = [
  "What exact headline rewrite would make you stay?",
  "What pricing or free-tier structure feels fair here?",
  "What trust proof was missing before you clicked?",
];

export function PersonaInterviewDrawer({
  trace,
  targetUrl,
  pageTitle,
  h1Headings = [],
  ctas = [],
  pricingSnippets = [],
  demoMode = false,
  onClose,
  onTestWhatIf,
}: PersonaInterviewDrawerProps) {
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [unlockCondition, setUnlockCondition] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([]);
    setUnlockCondition(null);
    setInput("");
    if (trace) {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [trace]);

  useEffect(() => {
    if (!trace) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [trace, onClose]);

  if (!trace) return null;

  const isConverted = trace.status === "CONVERTED";

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const nextHistory: InterviewMessage[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const resp = await askPersonaInterview({
        persona_name: trace.persona_name,
        persona_role: trace.persona_role,
        device: trace.device,
        patience: trace.patience,
        goal: trace.goal,
        status: trace.status,
        bounce_stage: trace.bounce_stage,
        raw_thought: trace.raw_thought,
        friction_point: trace.friction_point,
        target_url: targetUrl,
        page_title: pageTitle,
        h1_headings: h1Headings,
        ctas,
        pricing_snippets: pricingSnippets,
        history: messages,
        question: trimmed,
        demo_mode: demoMode,
      });
      setMessages([
        ...nextHistory,
        { role: "persona", content: resp.reply },
      ]);
      setUnlockCondition(resp.would_convert_if);
    } catch {
      setMessages([
        ...nextHistory,
        {
          role: "persona",
          content:
            "Connection hiccup reaching the interview endpoint — please try asking again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`1-on-1 Interview with ${trace.persona_name}`}
      onClick={onClose}
    >
      <div
        className="liquid-glass flex h-full w-full max-w-lg flex-col border-l border-separator bg-surface/92 backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-separator p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-appleBlue/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-appleBlue ring-1 ring-appleBlue/25">
                <MessageSquare className="h-3 w-3" />
                1-on-1 User Research
              </span>
              <span className="liquid-inset inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] text-labelSecondary">
                {trace.device === "mobile" ? (
                  <Smartphone className="h-3 w-3 text-appleBlue" />
                ) : (
                  <Monitor className="h-3 w-3 text-appleBlue" />
                )}
                {trace.device}
              </span>
            </div>
            <h3 className="mt-2 truncate text-lg font-bold tracking-tight text-label">
              {trace.persona_name}
            </h3>
            <p className="truncate text-xs text-labelSecondary">{trace.persona_role}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close interview drawer"
            className="liquid-inset rounded-full p-2 text-labelSecondary transition hover:text-label"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Conversation Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="liquid-inset rounded-[18px] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-labelTertiary">
                Initial Landing Reaction
              </span>
              {isConverted ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-appleGreen/15 px-2.5 py-0.5 text-[11px] font-semibold text-appleGreen">
                  <CheckCircle2 className="h-3 w-3" />
                  Converted ({trace.sentiment_score}/10)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-appleRed/15 px-2.5 py-0.5 text-[11px] font-semibold text-appleRed">
                  <XCircle className="h-3 w-3" />
                  Bounced ({trace.sentiment_score}/10)
                </span>
              )}
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-label">
              &ldquo;{trace.raw_thought}&rdquo;
            </p>
            <p className="mt-2 text-xs text-labelSecondary">
              <strong className="text-label">Noted Friction:</strong> {trace.friction_point}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-labelTertiary">
              Ask a Follow-Up
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => sendQuestion(q)}
                  className="liquid-inset rounded-full px-3 py-1.5 text-left text-xs text-label transition hover:border-appleBlue/50 hover:bg-appleBlue/12 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[86%] rounded-[18px] px-4 py-2.5 text-[13px] leading-relaxed ${
                    msg.role === "user"
                      ? "liquid-cta font-medium text-white"
                      : "liquid-inset text-label"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="liquid-inset inline-flex items-center gap-2 rounded-[18px] px-4 py-2.5 text-xs text-labelSecondary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-appleBlue" />
                  {trace.persona_name.split(" ")[0]} is replying...
                </div>
              </div>
            )}
          </div>

          {unlockCondition && (
            <div className="rounded-[18px] border border-appleGreen/30 bg-appleGreen/10 p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-appleGreen">
                <Sparkles className="h-3.5 w-3.5" />
                What Would Make {trace.persona_name.split(" ")[0]} Convert
              </div>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-label">
                {unlockCondition}
              </p>
              {onTestWhatIf && (
                <button
                  type="button"
                  onClick={() => {
                    onTestWhatIf(unlockCondition);
                    onClose();
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-appleGreen px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:opacity-90"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Re-Simulate Swarm With This Unlock
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="border-t border-separator p-4"
        >
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${trace.persona_name.split(" ")[0]} anything about this page...`}
              className="liquid-inset flex-1 rounded-full px-4 py-2.5 text-xs text-label placeholder:text-labelTertiary focus:border-appleBlue focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send interview question"
              className="liquid-cta inline-flex h-9 w-9 items-center justify-center rounded-full text-white transition disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
