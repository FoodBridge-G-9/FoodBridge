import React, { useId } from "react";

// Reusable labelled input/select/textarea with hint + error support.
export default function FormField({
  label,
  as = "input",
  hint,
  error,
  className = "",
  children,
  ...props
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const Control = as;

  return (
    <label className={`form-field ${error ? "has-error" : ""} ${className}`} htmlFor={id}>
      <span>{label}</span>
      <Control id={id} aria-invalid={error ? "true" : undefined} aria-describedby={describedBy} {...props}>
        {children}
      </Control>
      {hint && !error && (
        <small id={`${id}-hint`} className="field-hint">
          {hint}
        </small>
      )}
      {error && (
        <small id={`${id}-error`} className="field-error" role="alert">
          {error}
        </small>
      )}
    </label>
  );
}
