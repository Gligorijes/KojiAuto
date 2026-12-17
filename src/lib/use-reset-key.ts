"use client";

import { useEffect, useState } from "react";
import type { ActionState } from "./action-state";

/**
 * React resets uncontrolled form fields after every form action. While text
 * inputs pick up updated defaultValue props again, native <select> and radio
 * groups often keep the reset (initial) selection. Remounting the form with an
 * incremented key after a validation error restores all submitted values,
 * including selects and radios. On success the key stays unchanged.
 */
export function useResetKeyOnError(state: ActionState): number {
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (state.status === "error") {
      setKey((current) => current + 1);
    }
  }, [state]);

  return key;
}
