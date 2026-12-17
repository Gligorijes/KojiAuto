"use client";

import { useActionState } from "react";
import {
  changeOwnPasswordAction,
  disableTotpAction,
  verifyTotpSetupAction,
} from "@/actions/admin-users";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changeOwnPasswordAction, INITIAL_ACTION_STATE);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.status !== "idle" ? <ActionMessage state={state} /> : null}
      <Field
        name="currentPassword"
        label="Trenutna lozinka"
        type="password"
        autoComplete="current-password"
        required
        error={errors.currentPassword}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="newPassword"
          label="Nova lozinka"
          type="password"
          autoComplete="new-password"
          required
          error={errors.newPassword}
          hint="Najmanje 8 znakova."
        />
        <Field
          name="confirmPassword"
          label="Potvrdi novu lozinku"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword}
        />
      </div>
      <SubmitButton pendingLabel="Menjam lozinku…">Promeni lozinku</SubmitButton>
    </form>
  );
}

export function TotpVerifyForm() {
  const [state, formAction] = useActionState(verifyTotpSetupAction, INITIAL_ACTION_STATE);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.status !== "idle" ? <ActionMessage state={state} /> : null}
      <Field
        name="code"
        label="Kod iz authenticator aplikacije"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6 cifara"
        required
        error={errors.code}
        hint="Unesite trenutni 6-cifreni kod da biste potvrdili da aplikacija radi."
        className="max-w-xs"
      />
      <SubmitButton pendingLabel="Proveravam kod…">Potvrdi i uključi 2FA</SubmitButton>
    </form>
  );
}

export function TotpDisableForm({ enabled }: { enabled: boolean }) {
  const [state, formAction] = useActionState(disableTotpAction, INITIAL_ACTION_STATE);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.status !== "idle" ? <ActionMessage state={state} /> : null}
      <Field
        name="password"
        label="Potvrdi lozinku za isključivanje 2FA"
        type="password"
        autoComplete="current-password"
        required
        error={errors.password}
        className="max-w-sm"
      />
      <SubmitButton className="!bg-[#9a3412] hover:!bg-[#7c2d12]" pendingLabel="Čuvam…">
        {enabled ? "Isključi 2FA" : "Otkaži podešavanje 2FA"}
      </SubmitButton>
    </form>
  );
}
