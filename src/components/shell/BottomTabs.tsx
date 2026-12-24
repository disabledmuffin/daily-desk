"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MORE_ITEMS, TABS, isActive } from "@/lib/nav";
import { useWorkspace } from "@/lib/workspace";

/** Phone (<768px) bottom tab bar. */
export function BottomTabs() {
  const pathname = usePathname();
  const { counts } = useWorkspace();
  const moreActive = MORE_ITEMS.some((m) => isActive(pathname, m.href));

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-sidebar/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const active = isActive(pathname, t.href) || (t.href === "/more" && moreActive);
          const count = t.badge ? counts[t.badge] : 0;
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[12px] ${
                  active ? "font-semibold text-primary" : "text-muted"
                }`}
              >
                <span className="relative">
                  <Icon size={23} strokeWidth={active ? 2 : 1.6} aria-hidden="true" />
                  {count > 0 && (
                    <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-primary px-1 text-center text-[11px] leading-[18px] font-semibold text-primary-contrast">
                      {count}
                      <span className="sr-only"> {t.badgeLabel}</span>
                    </span>
                  )}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
