// Single-file preview of Daily Desk: the real components, with hash routing
// instead of Next.js routing so it runs inside a Claude artifact.
import { createRoot } from "react-dom/client";
import { AppShell } from "@/components/shell/AppShell";
import { usePathname } from "next/navigation";
import Today from "@/app/page";
import Inbox from "@/app/inbox/page";
import Todos from "@/app/todos/page";
import Calendar from "@/app/calendar/page";
import Waiting from "@/app/waiting/page";
import History from "@/app/history/page";
import Settings from "@/app/settings/page";
import More from "@/app/more/page";

const PAGES: Record<string, () => React.ReactNode> = {
  "/": Today,
  "/inbox": Inbox,
  "/todos": Todos,
  "/calendar": Calendar,
  "/waiting": Waiting,
  "/history": History,
  "/settings": Settings,
  "/more": More,
};

function Router() {
  const path = usePathname();
  const Page = PAGES[path] ?? Today;
  return <Page />;
}

createRoot(document.getElementById("root")!).render(
  <AppShell>
    <Router />
  </AppShell>,
);
