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
        name="email"
        label="Email adresa"
        type="email"
        autoComplete="username"
        placeholder="npr. admin@koji-auto.local"
        required
        error={state.fieldErrors?.email}
      />
      <Field
        name="password"
        label="Lozinka"
        type="password"
        autoComplete="current-password"
        placeholder="Unesite lozinku"
        required
        error={state.fieldErrors?.password}
      />
      <Field
        name="code"
        label="Kod za dvofaktorsku prijavu"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="6 cifara"
        maxLength={6}
        error={state.fieldErrors?.code}
        hint="Popunite samo ako vam je uključena dvofaktorska prijava (2FA)."
      />
      <SubmitButton className="w-full" pendingLabel="Prijavljivanje…">
        Prijavi se
      </SubmitButton>
      {pending ? (
        <p className="text-center text-xs text-muted" role="status">
          Provera podataka za prijavu…
        </p>
      ) : null}
    </form>
  );
}
