"use client";

import { Layers } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/lib/workspace";

export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { backend } = useWorkspace();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title={backend.label}
        className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-lg px-2 text-[15px] text-muted hover:text-ink lg:justify-start"
      >
        <Layers size={20} strokeWidth={1.6} aria-hidden="true" />
        <span className={compact ? "" : "sr-only lg:not-sr-only"}>{backend.label}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-2 w-64 rounded-xl border border-line bg-surface p-1.5 text-[15px] shadow-[0_8px_24px_rgba(46,42,37,0.08)]"
        >
          <div role="menuitemradio" aria-checked="true" className="flex items-center justify-between rounded-lg px-3 py-2.5">
            {backend.label} <span className="text-primary">✓</span>
          </div>
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-muted hover:bg-primary-soft hover:text-ink">
            Your Google account
            <div className="text-[13px]">Set up later in Settings → Data source</div>
          </Link>
        </div>
      )}
    </div>
  );
}
