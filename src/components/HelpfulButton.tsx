"use client";

import { useState, useTransition } from "react";
import { voteHelpfulAction } from "@/actions/review-feedback";

export function HelpfulButton({
  reviewId,
  initialCount,
}: {
  reviewId: string;
  initialCount: number;
}) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleClick(): void {
    if (voted || pending) return;
    startTransition(async () => {
      const result = await voteHelpfulAction(reviewId);
      if (!result.ok) {
        setMessage("Osvrt više nije dostupan za glasanje.");
        return;
      }
      setCount(result.count);
      setVoted(true);
      setMessage(
        result.alreadyVoted
          ? "Već ste označili ovaj osvrt kao koristan sa ovog pregledača."
          : "Hvala! Vaš glas je zabeležen.",
      );
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={voted || pending}
        aria-pressed={voted}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
          voted
            ? "border-forest bg-mint text-forest"
            : "border-line bg-surface text-muted hover:border-moss hover:text-forest"
        } disabled:cursor-default`}
      >
        <span aria-hidden>{voted ? "✓" : "+"}</span>
        {pending ? "Beležim…" : "Korisno"}
        <span className="tabular-nums">({count})</span>
      </button>
      {message ? (
        <span className="text-[11px] text-muted" role="status">
          {message}
        </span>
      ) : null}
    </div>
  );
}
