"use client";

import { useState } from "react";
import { secondaryButtonClass } from "@/components/form/styles";

type NavigatorWithShare = Navigator & {
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
};

/** Copies the current URL (or opens the native share sheet on mobile). */
export function ShareButton({
  label = "Podeli link",
  className = "",
  title,
  text,
}: {
  label?: string;
  className?: string;
  title?: string;
  text?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare(): Promise<void> {
    const url = window.location.href;
    const nav = navigator as NavigatorWithShare;
    try {
      if (typeof nav.share === "function" && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await nav.share({ title: title ?? document.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard/Share can be blocked; fall back to a prompt so the link is still available.
      window.prompt("Kopirajte link:", url);
    }
  }

  return (
    <button type="button" onClick={handleShare} className={`${secondaryButtonClass} ${className}`}>
      {copied ? "✓ Link kopiran" : label}
    </button>
  );
}
