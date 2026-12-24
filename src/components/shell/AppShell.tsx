import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/lib/workspace";
import { AssistantBar } from "./AssistantBar";
import { BottomTabs } from "./BottomTabs";
import { Sidebar } from "./Sidebar";
import { ServiceWorker } from "./ServiceWorker";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <WorkspaceProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-contrast focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col md:px-8 lg:px-11">
          <main id="main" className="flex-1 px-5 pt-6 md:px-0 md:pt-8">
            {children}
          </main>
          <AssistantBar />
          <div className="h-[calc(58px+env(safe-area-inset-bottom))] md:hidden" aria-hidden="true" />
        </div>
      </div>
      <BottomTabs />
      <ServiceWorker />
    </WorkspaceProvider>
  );
}
