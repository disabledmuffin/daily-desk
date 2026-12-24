// Small shared building blocks so every screen looks the same.
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function PageHeader({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8">
      <div>
        <h1 className="font-serif text-[36px] leading-[1.05] font-semibold tracking-[-0.02em] md:text-[48px]">{title}</h1>
        {sub && <p className="mt-2 text-[16px] text-muted md:text-[18px]">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "ghost"; size?: "md" | "sm" };

export function Button({ variant = "soft", size = "md", className = "", ...rest }: BtnProps) {
  const base = "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap disabled:opacity-50";
  const sizes = size === "sm" ? "min-h-[40px] px-3 text-[14px]" : "min-h-[44px] px-4 text-[15px]";
  const variants = {
    primary: "bg-primary text-primary-contrast hover:bg-primary-hover",
    soft: "border border-line bg-surface text-ink hover:border-primary hover:text-primary",
    ghost: "text-muted hover:text-ink",
  };
  return <button type="button" className={`${base} ${sizes} ${variants[variant]} ${className}`} {...rest} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</div>;
}

export function Chip({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "green" | "warn" }) {
  const tones = {
    muted: "bg-bg text-muted border border-line",
    green: "bg-primary-soft text-primary",
    warn: "bg-away text-away-ink",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`min-h-[38px] rounded-lg px-4 text-[15px] ${value === o.id ? "bg-primary font-semibold text-primary-contrast" : "text-ink hover:bg-primary-soft"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-muted">{children}</p>;
}

export function SectionTitle({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h2 className="mb-3 flex items-baseline gap-2 text-[18px] font-semibold md:text-[20px]">
      {children}
      {count !== undefined && <span className="text-[15px] font-normal text-muted">{count}</span>}
    </h2>
  );
}

/** "Mon, Dec 21" from YYYY-MM-DD, read as a local date. */
export function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export function daysFromToday(iso: string, now = new Date()) {
  const a = new Date(`${iso}T12:00:00`);
  const b = new Date(now);
  b.setHours(12, 0, 0, 0);
  return Math.round((+a - +b) / 86_400_000);
}

export function relativeDue(iso: string) {
  const d = daysFromToday(iso);
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d < 0) return `${-d} ${d === -1 ? "day" : "days"} overdue`;
  if (d < 7) return `Due ${new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "long" })}`;
  return `Due ${shortDate(iso)}`;
}
