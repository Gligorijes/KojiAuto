"use client";

import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { errorClass, hintClass, inputClass, inputErrorClass, labelClass } from "./styles";

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "name" | "id" | "className"> & {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  id?: string;
  className?: string;
  children: ReactNode;
};

export function SelectField({
  name,
  label,
  error,
  hint,
  id,
  className = "",
  required,
  children,
  ...rest
}: SelectFieldProps) {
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
      <select
        id={fieldId}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClass} ${error ? inputErrorClass : ""}`}
        {...rest}
      >
        {children}
      </select>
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
