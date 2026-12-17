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
        {children}
        <CompareBar />
      </body>
    </html>
  );
}
