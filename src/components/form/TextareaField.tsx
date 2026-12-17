"use client";

import { useId, type TextareaHTMLAttributes } from "react";
import { errorClass, hintClass, inputClass, inputErrorClass, labelClass } from "./styles";

type TextareaFieldProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "name" | "id" | "className"
> & {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  id?: string;
  className?: string;
};

export function TextareaField({
  name,
  label,
  error,
  hint,
  id,
  className = "",
  required,
  ...rest
}: TextareaFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? `field-${name}-${generatedId}`;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={fieldId} className={labelClass}>
        {label}
        {required ? (
          <span className="ml-0.5 text-ember" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      <textarea
        id={fieldId}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClass} min-h-28 resize-y leading-6 ${error ? inputErrorClass : ""}`}
        {...rest}
      />
      {hint && !error ? (
        <p id={`${fieldId}-hint`} className={hintClass}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${fieldId}-error`} className={errorClass}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
