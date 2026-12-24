"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, isActive } from "@/lib/nav";
import { useWorkspace } from "@/lib/workspace";
import { LogoTile } from "./Logo";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

/** Desktop (≥1024px): full sidebar. Tablet (768–1023px): icons only. Hidden on phones. */
export function Sidebar() {
  const pathname = usePathname();
  const { counts } = useWorkspace();

  return (
    <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line bg-sidebar md:flex lg:w-[262px]">
      <div className="flex items-center gap-4 px-3.5 pt-9 pb-9 lg:px-5">
        <LogoTile size={48} />
        <div className="hidden lg:block">
          <div className="font-serif text-[27px] leading-tight font-semibold tracking-[-0.01em]">Daily Desk</div>
          <div className="text-[15px] text-muted">Your work, in view</div>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-1.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            const count = item.badge ? counts[item.badge] : 0;
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={`relative flex min-h-[52px] items-center gap-4 rounded-xl px-3.5 text-[18px] transition-colors justify-center lg:justify-start ${
                    active ? "bg-primary-soft font-semibold text-primary" : "text-ink hover:bg-primary-soft/60"
                  }`}
                >
                  <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
                  <span className="sr-only lg:not-sr-only lg:flex-1">{item.label}</span>
                  {count > 0 && (
                    <>
                      <span className="hidden text-[16px] text-muted tabular-nums lg:inline" aria-hidden="true">
                        {count}
                      </span>
                      <span
                        className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary lg:hidden"
                        aria-hidden="true"
                      />
                      <span className="sr-only">
                        , {count} {item.badgeLabel}
                      </span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mx-4 border-t border-line py-4">
        <WorkspaceSwitcher />
      </div>
    </aside>
  );
}
