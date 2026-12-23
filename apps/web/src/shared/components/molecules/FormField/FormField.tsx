import { Text } from "@/shared/components/atoms";

import type { FormFieldProps } from "./FormField.types";
import { describeField, fieldNoteIds } from "./FormField.utils";

/**
 * Label, field and its hint or error. The field (the direct child with the same `id`) is described by them, so a
 * screen reader says why it is invalid every time the focus comes back.
 */

export function FormField({
  id,
  label,
  children,
  className,
  variant = "sheet",
  error,
  hint,
}: FormFieldProps) {
  const ids = fieldNoteIds(id);
  return (
    <div className={className}>
      <Text variant={variant === "login" ? "label" : "fieldLabel"} htmlFor={id} className="mb-1.5">
        {label}
      </Text>
      {describeField(children, id, error ? ids.error : hint ? ids.hint : null)}
      {hint && !error && (
        <p id={ids.hint} className="mt-1.5 font-sans text-[13px] text-muted-strong">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={ids.error}
          role="alert"
          className="mt-1.5 font-sans text-[13px] font-semibold text-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
