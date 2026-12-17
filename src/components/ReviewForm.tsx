"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitReviewAction } from "@/actions/reviews";
import { ActionMessage } from "@/components/form/ActionMessage";
import { Field } from "@/components/form/Field";
import { SubmitButton } from "@/components/form/SubmitButton";
import { TextareaField } from "@/components/form/TextareaField";
import { errorClass, primaryButtonClass, secondaryButtonClass } from "@/components/form/styles";
import { INITIAL_ACTION_STATE } from "@/lib/action-state";
import type { RatingKey } from "@/lib/domain";
import { ratingLabels } from "@/lib/labels";
import { useResetKeyOnError } from "@/lib/use-reset-key";

const RATING_HINTS: Record<RatingKey, string> = {
  reliability: "1 = često se kvari, 5 = veoma pouzdan",
  runningCosts: "1 = veoma skupo održavanje, 5 = veoma niski troškovi",
  comfort: "1 = neudoban, 5 = veoma udoban",
  performance: "1 = slabe performanse, 5 = odlične performanse",
  partsAvailability: "1 = delovi se teško nalaze, 5 = lako su dostupni",
};

const RATING_ORDER: RatingKey[] = [
  "reliability",
  "runningCosts",
  "comfort",
  "performance",
  "partsAvailability",
];

const CHOICES = [1, 2, 3, 4, 5] as const;

function RatingField({
  name,
  selectedValue,
  error,
}: {
  name: RatingKey;
  selectedValue: string;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">
        {ratingLabels[name]}
        <span className="ml-0.5 text-ember" aria-hidden>
          *
        </span>
      </legend>
      <p className="mt-0.5 text-xs text-muted">{RATING_HINTS[name]}</p>
      <div className="mt-2 flex items-center gap-2">
        {CHOICES.map((choice) => (
          <label key={choice} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={choice}
              required={choice === 1}
              defaultChecked={selectedValue === String(choice)}
              aria-label={`${ratingLabels[name]}: ${choice} od 5`}
              className="peer sr-only"
            />
            <span className="inline-grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-sm font-semibold text-muted transition-colors peer-checked:border-forest peer-checked:bg-forest peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-moss/30 peer-hover:border-moss">
              {choice}
            </span>
          </label>
        ))}
      </div>
      {error ? <p className={errorClass}>{error}</p> : null}
    </fieldset>
  );
}

export function ReviewForm({ variantId }: { variantId: string }) {
  const [state, formAction, pending] = useActionState(submitReviewAction, INITIAL_ACTION_STATE);
  const formKey = useResetKeyOnError(state);
  const values = state.values;
  const errors = state.fieldErrors ?? {};

  if (state.status === "success") {
    return (
      <div className="rounded-[28px] border border-line bg-surface p-5 sm:p-6">
        <ActionMessage state={state} />
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/automobili/${variantId}`} className={primaryButtonClass}>
            Nazad na automobil
          </Link>
          <Link href="/#rezultati" className={secondaryButtonClass}>
            Nazad na pretragu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      key={formKey}
      action={formAction}
      className="rounded-[28px] border border-line bg-surface p-5 shadow-[0_20px_50px_-45px_rgba(19,37,30,0.5)] sm:p-6"
    >
      <input type="hidden" name="variantId" value={variantId} />

      {state.status === "error" ? <ActionMessage state={state} className="mb-5" /> : null}

      <div className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            name="author"
            label="Ime ili nadimak"
            required
            maxLength={60}
            autoComplete="name"
            placeholder="npr. Petar P."
            defaultValue={values?.author ?? ""}
            error={errors.author}
            hint="Prikazuje se uz osvrt. Nemojte unositi broj telefona, adresu ili druge lične podatke."
          />
          <Field
            name="email"
            label="Email (opciono)"
            type="email"
            autoComplete="email"
            placeholder="npr. petar@example.com"
            defaultValue={values?.email ?? ""}
            error={errors.email}
            hint="Za verifikaciju vlasnika i obaveštenje kada osvrt bude odobren. Ne prikazuje se javno."
          />
        </div>

        <fieldset>
          <legend className="text-sm font-semibold text-ink">Ocene</legend>
          <p className="mt-1 text-xs leading-5 text-muted">
            Ocene idu od 1 do 5, pri čemu je 5 uvek najbolja ocena. Za troškove održavanja 5 znači
            najniže troškove.
          </p>
          <div className="mt-3 grid gap-5 sm:grid-cols-2">
            {RATING_ORDER.map((name) => (
              <RatingField
                key={name}
                name={name}
                selectedValue={values?.[name] ?? ""}
                error={errors[name]}
              />
            ))}
          </div>
        </fieldset>

        <TextareaField
          name="text"
          label="Vaše iskustvo"
          required
          rows={6}
          maxLength={2000}
          placeholder="Šta vam se dopada, šta vas je iznenadilo i šta biste rekli nekom ko razmišlja o istom automobilu?"
          defaultValue={values?.text ?? ""}
          error={errors.text}
          hint="Najmanje 20 znakova. Pišite sopstvenim rečima — nemojte kopirati osvrte sa drugih sajtova."
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            name="mileage"
            label="Kilometraža (km)"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            required
            placeholder="npr. 165000"
            defaultValue={values?.mileage ?? ""}
            error={errors.mileage}
            hint="Koliko je automobil prešao dok je kod vas?"
          />
          <Field
            name="monthsOwned"
            label="Koliko meseci ste vlasnik?"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            placeholder="npr. 24"
            defaultValue={values?.monthsOwned ?? ""}
            error={errors.monthsOwned}
          />
        </div>

        <fieldset className="rounded-2xl border border-line/80 bg-paper/40 p-4">
          <legend className="px-1 text-sm font-semibold text-ink">
            Veća popravka ili kvar (opciono)
          </legend>
          <p className="text-xs leading-5 text-muted">
            Ako ste imali značajniju popravku, podelite šta je urađeno i koliko je koštalo — to
            pomaže drugim kupcima da predvide troškove.
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1.4fr_0.6fr]">
            <TextareaField
              name="repairDescription"
              label="Opis popravke"
              rows={2}
              maxLength={600}
              placeholder="npr. Zamena hladnjaka EGR ventila i čišćenje usisne grane."
              defaultValue={values?.repairDescription ?? ""}
              error={errors.repairDescription}
            />
            <Field
              name="repairCostEur"
              label="Trošak popravke (€)"
              type="number"
              inputMode="numeric"
              min={0}
              max={100_000}
              step={10}
              placeholder="npr. 250"
              defaultValue={values?.repairCostEur ?? ""}
              error={errors.repairCostEur}
            />
          </div>
        </fieldset>

        <div>
          <label htmlFor="review-photo" className="block text-sm font-semibold text-ink">
            Fotografija (opciono)
          </label>
          <input
            id="review-photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-invalid={errors.photo ? true : undefined}
            aria-describedby="review-photo-hint"
            className="mt-1.5 block w-full cursor-pointer rounded-xl border border-dashed border-line bg-paper/50 px-3.5 py-3 text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-moss"
          />
          <p id="review-photo-hint" className="mt-1 text-xs leading-5 text-muted">
            JPEG, PNG ili WebP, najviše 3 MB. Fotografija se prikazuje uz osvrt nakon odobrenja.
            Izbegavajte dokumente i tablice sa ličnim podacima. Ako slanje prijavi grešku, izaberite
            fotografiju ponovo.
          </p>
          {errors.photo ? <p className={errorClass}>{errors.photo}</p> : null}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-xs leading-5 text-muted">
          Osvrt se objavljuje nakon odobrenja administratora. Ako ostavite email, poslaćemo vam
          link za verifikaciju vlasnika i obaveštenje kada osvrt bude odobren.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/automobili/${variantId}`} className={secondaryButtonClass}>
            Otkaži
          </Link>
          <SubmitButton pendingLabel="Šaljem osvrt…">Pošalji na moderaciju</SubmitButton>
        </div>
      </div>
      {pending ? (
        <p className="mt-3 text-xs text-muted" role="status">
          Osvrt se šalje… (fotografija može produžiti slanje)
        </p>
      ) : null}
    </form>
  );
}
