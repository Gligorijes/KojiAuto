"use client";

import { useActionState } from "react";
import { createAdminUserAction } from "@/actions/admin-users";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { ADMIN_ROLES } from "@/lib/domain";
import { adminRoleDescriptions, adminRoleLabels } from "@/lib/labels";

export function AdminUserCreateForm() {
  const [state, formAction] = useActionState(createAdminUserAction, INITIAL_ACTION_STATE);
  const errors = state.fieldErrors ?? {};
  const values = state.values;

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.status !== "idle" ? <ActionMessage state={state} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          name="name"
          label="Ime i prezime"
          required
          maxLength={60}
          placeholder="npr. Ana Petrović"
          defaultValue={values?.name ?? ""}
          error={errors.name}
        />
        <Field
          name="email"
          label="Email adresa"
          type="email"
          autoComplete="off"
          required
          placeholder="npr. ana@example.com"
          defaultValue={values?.email ?? ""}
          error={errors.email}
        />
        <SelectField
          name="role"
          label="Rola"
          required
          defaultValue={values?.role ?? "moderator"}
          error={errors.role}
        >
          {ADMIN_ROLES.map((role) => (
            <option key={role} value={role}>
              {adminRoleLabels[role]}
            </option>
          ))}
        </SelectField>
        <Field
          name="password"
          label="Početna lozinka"
          type="password"
          autoComplete="new-password"
          required
          error={errors.password}
          hint="Najmanje 8 znakova. Korisnik treba da je promeni nakon prve prijave."
        />
      </div>
      <p className="text-xs leading-5 text-muted">
        {ADMIN_ROLES.map((role) => `${adminRoleLabels[role]}: ${adminRoleDescriptions[role]}`).join(" ")}
      </p>
      <SubmitButton pendingLabel="Kreiram nalog…">Kreiraj nalog</SubmitButton>
    </form>
  );
}
