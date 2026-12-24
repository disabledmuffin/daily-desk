"use client";

import { Sparkle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { NAV, isActive } from "@/lib/nav";
import { useWorkspace } from "@/lib/workspace";

/**
 * Global "Ask your assistant…" bar (spec §5.9). Phase 1 is the shell only: it
 * shows where answers will appear and logs the question. Claude tool use
 * arrives in Phase 6.
 */
export function AssistantBar() {
  const pathname = usePathname();
  const { log } = useWorkspace();
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const screen = NAV.find((n) => isActive(pathname, n.href))?.label ?? "this screen";

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = q.trim();
    if (!text) return;
    log("assistant", `Asked on ${screen}: “${text}”`);
    setAnswer(
      `I saw your question about ${screen}. The assistant isn't connected yet; it arrives in Phase 6 with Claude tool use. It will prepare drafts and changes for you to confirm, and it can never send email.`,
    );
    setQ("");
  }

  return (
    <div
      className="sticky bottom-[calc(58px+env(safe-area-inset-bottom))] z-10 mt-auto bg-gradient-to-t from-bg via-bg to-transparent px-4 pt-6 pb-3 md:bottom-0 md:px-0 md:pb-6"
    >
      {answer && (
        <div role="status" className="mb-2 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-[15px]">
          <Sparkle size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p className="flex-1">{answer}</p>
          <button type="button" onClick={() => setAnswer(null)} aria-label="Dismiss answer" className="-m-2 p-2 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>
      )}
      <form
        onSubmit={submit}
        className="flex items-center gap-3 rounded-2xl border border-line bg-surface py-2 pr-2 pl-5 focus-within:border-primary"
      >
        <Sparkle size={24} strokeWidth={1.5} className="shrink-0 text-primary" aria-hidden="true" />
        <label htmlFor="assistant-input" className="sr-only">
          Ask your assistant
        </label>
        <input
          id="assistant-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask your assistant…"
          autoComplete="off"
          className="min-h-[44px] min-w-0 flex-1 bg-transparent text-[17px] placeholder:text-muted focus:outline-none md:text-[19px]"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-primary px-5 text-[17px] font-semibold text-primary-contrast hover:bg-primary-hover md:min-w-[82px]"
        >
          Go
        </button>
      </form>
    </div>
  );
}
