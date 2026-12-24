import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { MORE_ITEMS } from "@/lib/nav";
import { WorkspaceSwitcher } from "@/components/shell/WorkspaceSwitcher";

export default function MorePage() {
  return (
    <div className="mx-auto max-w-[600px]">
      <h1 className="font-serif text-[36px] leading-tight font-semibold tracking-[-0.02em]">More</h1>
      <ul className="mt-6 rounded-2xl border border-line bg-surface">
        {MORE_ITEMS.map(({ href, label, icon: Icon }) => (
          <li key={href} className="border-line not-last:border-b">
            <Link href={href} className="flex min-h-[56px] items-center gap-4 px-5 text-[17px]">
              <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <ChevronRight size={18} className="text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-2xl border border-line bg-surface px-3 py-1">
        <WorkspaceSwitcher compact />
      </div>
    </div>
  );
}
