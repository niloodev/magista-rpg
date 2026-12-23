import { cloneElement, isValidElement, type AriaAttributes, type ReactNode } from "react";

/** Ids of the hint and of the error of a field. */
export function fieldNoteIds(id: string) {
  return { hint: `${id}-hint`, error: `${id}-error` };
}

/** The field pointing to its note through `aria-describedby`, unless it already says what describes it. */
export function describeField(field: ReactNode, id: string, noteId: string | null): ReactNode {
  if (!noteId || !isValidElement<{ id?: string } & AriaAttributes>(field)) return field;
  if (field.props.id !== id || field.props["aria-describedby"]) return field;
  return cloneElement(field, { "aria-describedby": noteId });
}
