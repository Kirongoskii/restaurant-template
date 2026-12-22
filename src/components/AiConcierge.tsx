"use client";

import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Sparkles, ArrowUpRight } from "lucide-react";
import type { ConciergeAction } from "@/app/api/concierge/route";

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
  action?: ConciergeAction;
}

interface AiConciergeProps {
  onAction: (action: ConciergeAction) => void;
  hasStickyBar?: boolean;
}

const QUICK_PROMPTS = [
  "Recommend a wood-fire dinner for two",
  "What's vegetarian & gluten-free?",
  "Book Garden Terrace for Friday 7 PM",
  "Private dining for 12 guests",
];

export default function AiConcierge({ onAction, hasStickyBar = false }: AiConciergeProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Karibu to Karura Table. I'm your AI Maître D' — ask me for dish or wine pairings, dietary options, private chef's table quotes, or let me pre-fill your table reservation.",
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || "I'd be happy to help you with our menu or a table booking.",
          action: data.action,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "I'm momentarily reconnecting — you can also message our Karen host desk directly on WhatsApp at +254 113 196 070.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Editorial floating trigger — restrained espresso & linen, glides up if bag bar is open */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AI Maître D' Concierge"
        className={`fixed right-3.5 z-40 flex items-center gap-2 border border-[#1C1917] bg-[#1C1917]/95 px-3 py-2 text-[10px] font-medium tracking-[0.14em] uppercase text-[#FAF7F2] shadow-md transition-all duration-300 hover:bg-[#A34828] hover:border-[#A34828] cursor-pointer ${
          hasStickyBar ? "bottom-16 sm:bottom-16" : "bottom-3.5"
        }`}
      >
        <Sparkles className="h-3.5 w-3.5 text-[#E8C59B]" />
        <span>Maître D&apos;</span>
      </button>

      {/* Slide-over drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 backdrop-blur-[2px]">
          <div
            className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-[#FAF7F2] shadow-2xl"
            role="dialog"
            aria-label="Karura Table AI Maître D' Concierge"
          >
            <div className="flex items-center justify-between border-b border-hairline px-5 py-4 bg-[#F1EAE0]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A34828]">
                  Karura Table · AI Concierge
                </p>
                <h3 className="font-serif text-2xl text-[#1C1917]">Maître D&apos; Desk</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close concierge"
                className="flex h-9 w-9 items-center justify-center border border-hairline bg-[#FAF7F2] text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-[#1C1917] text-[#FAF7F2]"
                        : "border border-hairline bg-[#F1EAE0]/70 text-[#1C1917]"
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => {
                        onAction(msg.action!);
                        setOpen(false);
                      }}
                      className="mt-2 inline-flex items-center gap-1.5 border border-[#A34828] bg-[#FAF7F2] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A34828] hover:bg-[#A34828] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                    >
                      <span>{msg.action.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {loading && (
                <div className="inline-flex items-center gap-2 border border-hairline bg-[#F1EAE0]/70 px-3.5 py-2.5 text-xs text-[#57534E]">
                  <MessageSquare className="h-3.5 w-3.5 animate-pulse text-[#A34828]" />
                  Checking tonight&apos;s kitchen notes…
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick prompt chips */}
            <div className="border-t border-hairline bg-[#F1EAE0]/50 px-5 py-3">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                Quick questions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="border border-hairline bg-[#FAF7F2] px-2.5 py-1.5 text-xs text-[#1C1917] hover:border-[#A34828] hover:text-[#A34828] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-hairline bg-[#FAF7F2] px-4 py-3.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about dishes, pairings, or tables…"
                className="flex-1 border border-hairline bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#A34828] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 items-center justify-center bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A34828] disabled:opacity-40 transition-colors cursor-pointer"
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
