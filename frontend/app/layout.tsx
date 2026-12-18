import type { Metadata, Viewport } from "next";

import { ChatLauncher } from "@/components/ChatLauncher";
import { Nav } from "@/components/Nav";

import "./globals.css";

export const metadata: Metadata = {
  title: "Paytm Rakshak · AI UPI Fraud Prevention & Investigation",
  description:
    "Paytm Rakshak is an AI-powered UPI fraud prevention and investigation platform that detects suspicious payment behaviour, explains financial risks in understandable language, and supports structured fraud investigation.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-page text-ink">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-ink">
          Skip to content
        </a>
        <Nav />
        <main id="main" tabIndex={-1} className="animate-rise mx-auto max-w-7xl px-4 py-8 outline-none">{children}</main>
        <ChatLauncher />
        <footer className="border-t border-line/70">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-muted">
            <span><strong className="font-semibold text-ink-2">Paytm Rakshak</strong> · Paytm Hackathon Project (Prototype) · Not an official Paytm product</span>
            <span>Synthetic UPI data only · The AI explains risk signals, humans decide</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
