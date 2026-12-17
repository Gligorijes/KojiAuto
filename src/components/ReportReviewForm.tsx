"use client";

import { useActionState } from "react";
import { reportReviewAction } from "@/actions/review-feedback";
import { ActionMessage } from "@/components/form/ActionMessage";
import { SelectField } from "@/components/form/SelectField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextareaField } from "@/components/form/TextareaField";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import { REVIEW_REPORT_REASONS } from "@/lib/domain";
import { reportReasonLabels } from "@/lib/labels";

export function ReportReviewForm({ reviewId }: { reviewId: string }) {
  const [state, formAction] = useActionState(reportReviewAction, INITIAL_ACTION_STATE);

  if (state.status === "success") {
    return <ActionMessage state={state} className="mt-2" />;
  }

  const values = state.values;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-3 space-y-3 rounded-2xl border border-line bg-paper/45 p-4">
      <input type="hidden" name="reviewId" value={reviewId} />
      {state.status === "error" ? <ActionMessage state={state} /> : null}
      <SelectField
        name="reason"
        label="Razlog prijave"
        required
        defaultValue={values?.reason ?? ""}
        error={errors.reason}
      >
        <option value="">Izaberite razlog…</option>
        {REVIEW_REPORT_REASONS.map((reason) => (
          <option key={reason} value={reason}>
            {reportReasonLabels[reason]}
          </option>
        ))}
      </SelectField>
      <TextareaField
        name="note"
        label="Napomena (opciono)"
        rows={2}
        maxLength={500}
        placeholder="Kratko objasnite problem ako želite."
        defaultValue={values?.note ?? ""}
        error={errors.note}
      />
      <SubmitButton className="!px-4 !py-2 !text-xs" pendingLabel="Šaljem prijavu…">
        Pošalji prijavu administratoru
      </SubmitButton>
    </form>
  );
}
