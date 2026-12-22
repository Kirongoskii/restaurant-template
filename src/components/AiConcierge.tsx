"use client";

import React, { useState, useRef, useEffect } from "react";
import { Sparkles, X, Send, ArrowUpRight, Plus, ChevronDown, ChevronUp } from "lucide-react";
import type { ConciergeAction } from "@/app/api/concierge/route";

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
  actions?: ConciergeAction[];
}

interface AiConciergeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAction: (action: ConciergeAction) => void;
  hasStickyBar: boolean;
  showFloatingTrigger?: boolean;
}

const QUICK_PROMPTS = [
  "Recommend a wood-fire dinner for two",
  "Vegetarian & gluten-free anniversary for 4 on the Terrace",
  "Book Garden Terrace for Friday 7 PM",
  "Private dining for 12 guests",
];

export default function AiConcierge({ open, onOpenChange, onAction, hasStickyBar, showFloatingTrigger = false }: AiConciergeProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Karibu to Karura Table. I'm your Maître D' — ask me for wood-fire dish pairings, dietary accommodations, Nairobi delivery times, or let me pre-fill your table on our room map.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setShowSuggestions(false);
    setLoading(true);

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      const actionList: ConciergeAction[] = Array.isArray(data.actions)
        ? data.actions
        : data.action
          ? [data.action]
          : [];
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || "I'd be happy to help with our menu or reservations.",
          actions: actionList,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "I'm having a brief connection pause. You can browse our full menu or reserve directly on the room map below.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Sleek, compact floating trigger — clears sticky takeaway bar & avoids covering form buttons */}
      {showFloatingTrigger && !open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open Maître D' AI Concierge"
          className={[
            "fixed left-4 z-40 flex items-center gap-2 border border-[#FAF7F2]/15 bg-[#1C1917] px-3.5 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#FAF7F2] shadow-lg hover:bg-[#A34828] transition-all cursor-pointer",
            hasStickyBar ? "bottom-18" : "bottom-5",
          ].join(" ")}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#E8C59B]" />
          <span>Maître D&apos;</span>
        </button>
      )}

      {/* Editorial Concierge Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/40 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col bg-[#FAF7F2] text-[#1C1917] shadow-2xl border-l border-hairline">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A34828]">
                  Karura Table · AI Concierge
                </p>
                <h3 className="font-serif text-xl font-medium text-[#1C1917]">
                  Maître D&apos; Desk
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close Maître D' Concierge"
                className="flex h-9 w-9 items-center justify-center border border-hairline text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conversation Stream — generous viewport height */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={m.role === "user" ? "flex justify-end" : "flex flex-col items-start"}
                >
                  <div
                    className={[
                      "max-w-[90%] px-4 py-3 text-sm leading-relaxed whitespace-pre-line",
                      m.role === "user"
                        ? "bg-[#1C1917] text-[#FAF7F2]"
                        : "border border-hairline bg-[#F1EAE0]/70 text-[#1C1917]",
                    ].join(" ")}
                  >
                    {m.text}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.actions.map((act, aIdx) => (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => {
                            onAction(act);
                            if (act.type !== "add_to_bag") onOpenChange(false);
                          }}
                          className={[
                            "inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer",
                            aIdx === 0
                              ? "border border-[#A34828] bg-[#A34828] text-[#FAF7F2] hover:bg-[#86381D]"
                              : "border border-[#A34828]/50 bg-[#FAF7F2] text-[#A34828] hover:bg-[#A34828] hover:text-[#FAF7F2]",
                          ].join(" ")}
                        >
                          {act.type === "add_to_bag" ? (
                            <Plus className="h-3 w-3" />
                          ) : null}
                          <span>{act.label}</span>
                          {act.type !== "add_to_bag" ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="inline-block border border-hairline bg-[#F1EAE0]/70 px-4 py-2.5 text-xs text-[#57534E]">
                  Consulting the kitchen &amp; cellar…
                </div>
              )}
            </div>

            {/* Collapsible Quick Questions */}
            <div className="border-t border-hairline bg-[#F1EAE0]/50 px-5 py-2.5">
              <button
                type="button"
                onClick={() => setShowSuggestions((s) => !s)}
                className="flex w-full items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
              >
                <span>Quick questions</span>
                {showSuggestions ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </button>
              {showSuggestions && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="border border-hairline bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#1C1917] hover:border-[#A34828] hover:text-[#A34828] transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-hairline bg-[#FAF7F2] px-4 py-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about dishes, pairings, or tables…"
                className="flex-1 border border-hairline bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#A34828] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-9 w-9 items-center justify-center bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
