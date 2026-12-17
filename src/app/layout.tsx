import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { CompareBar } from "@/components/compare/CompareBar";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "KojiAuto — vodič za polovne automobile",
    template: "%s · KojiAuto",
  },
  description:
    "KojiAuto pomaže kupcima u Srbiji da izaberu polovni automobil: specifikacije, cene u evrima, poznati kvarovi i iskustva vlasnika.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#173e32",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sr-Latn" data-scroll-behavior="smooth">
      <body>
        <a
          href="#sadrzaj"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-forest focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Preskoči na sadržaj
        </a>
        {children}
        <CompareBar />
      </body>
    </html>
  );
}
