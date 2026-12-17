"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { primaryButtonClass } from "./styles";

export function SubmitButton({
  children,
  pendingLabel = "Čuvanje…",
  className = "",
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${primaryButtonClass} ${className}`}>
      {pending ? pendingLabel : children}
    </button>
  );
}
