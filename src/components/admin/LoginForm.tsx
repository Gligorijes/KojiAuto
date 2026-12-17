"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/auth";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, INITIAL_ACTION_STATE);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {state.status === "error" ? <ActionMessage state={state} /> : null}
      <Field
        name="password"
        label="Lozinka"
        type="password"
        autoComplete="current-password"
        placeholder="Unesite administratorsku lozinku"
        required
        autoFocus
        error={state.fieldErrors?.password}
      />
      <SubmitButton className="w-full" pendingLabel="Prijavljivanje…">
        Prijavi se
      </SubmitButton>
      {pending ? (
        <p className="text-center text-xs text-muted" role="status">
          Provera lozinke…
        </p>
      ) : null}
    </form>
  );
}
