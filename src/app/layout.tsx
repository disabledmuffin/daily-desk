import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { AppShell } from "@/components/shell/AppShell";
import { asset } from "@/lib/base-path";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: "Daily Desk",
  description: "Your work, in view.",
  applicationName: "Daily Desk",
  appleWebApp: { capable: true, title: "Daily Desk", statusBarStyle: "default" },
  icons: { icon: asset("/icons/icon.svg"), apple: asset("/icons/apple-touch-icon.png") },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF5EE" },
    { media: "(prefers-color-scheme: dark)", color: "#1F1C19" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme becomes a user setting in Phase 2 (Settings → Appearance).
    <html lang="en" data-theme="light" className={`${inter.variable} ${fraunces.variable} antialiased`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
