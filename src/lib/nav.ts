import { CalendarDays, Clock, History, Inbox, ListTodo, MoreHorizontal, Settings, Sun, type LucideIcon } from "lucide-react";
import type { NavCounts } from "./types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: keyof NavCounts;
  badgeLabel?: string;
};

export const NAV: NavItem[] = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/inbox", label: "Inbox actions", icon: Inbox, badge: "inbox", badgeLabel: "emails need you" },
  { href: "/todos", label: "To-dos", icon: ListTodo },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, badge: "calendar", badgeLabel: "calendar conflicts" },
  { href: "/waiting", label: "Waiting", icon: Clock, badge: "waiting", badgeLabel: "overdue" },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Phone bottom tab bar: Today, Inbox, To-dos, Calendar, More.
export const TABS: NavItem[] = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/inbox", label: "Inbox", icon: Inbox, badge: "inbox", badgeLabel: "emails need you" },
  { href: "/todos", label: "To-dos", icon: ListTodo },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, badge: "calendar", badgeLabel: "calendar conflicts" },
  { href: "/more", label: "More", icon: MoreHorizontal },
];

export const MORE_ITEMS = NAV.filter((n) => ["/waiting", "/history", "/settings"].includes(n.href));

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}
