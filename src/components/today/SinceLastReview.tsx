import Link from "next/link";
import { CircleCheck, FileText, Reply } from "lucide-react";
import type { ReviewStats } from "@/lib/types";

export function SinceLastReview({ stats }: { stats: ReviewStats }) {
  const items = [
    { href: "/inbox", icon: FileText, text: `${stats.newMatters} new ${stats.newMatters === 1 ? "matter" : "matters"}` },
    { href: "/history", icon: CircleCheck, text: `${stats.resolved} resolved` },
    { href: "/waiting", icon: Reply, text: `${stats.awaitingReply} awaiting reply` },
  ];
  return (
    <section aria-labelledby="review-h">
      <h2 id="review-h" className="mb-4 font-serif text-[26px] font-semibold tracking-[-0.01em] lg:text-[30px]">
        Since last review
      </h2>
      <ul className="grid grid-cols-1 rounded-2xl border border-line bg-surface sm:grid-cols-3">
        {items.map(({ href, icon: Icon, text }) => (
          <li key={href} className="border-line not-last:border-b sm:not-last:border-r sm:not-last:border-b-0 sm:my-3">
            <Link href={href} className="flex min-h-[56px] items-center justify-center gap-3 px-4 py-2 text-[17px] hover:text-primary sm:min-h-[44px] lg:text-[18px]">
              <Icon size={24} strokeWidth={1.5} className="shrink-0 text-ink" aria-hidden="true" />
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
