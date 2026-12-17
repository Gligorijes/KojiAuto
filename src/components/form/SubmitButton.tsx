"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { primaryButtonClass } from "./styles";

export function SubmitButton({
  children,
  pendingLabel = "Čuvanje…",
  className = "",
  disabled = false,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={`${primaryButtonClass} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
