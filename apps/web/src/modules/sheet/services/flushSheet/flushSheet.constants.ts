export const SAVE_RECONCILE_ATTEMPTS = 1;

export const SAVE_CONFLICT_ERROR =
  "A ficha foi alterada em outro lugar enquanto você editava. Tente salvar de novo.";

/** Answers that mean the account no longer has the sheet (403: access removed, 404: deleted). */
export const SHEET_LOST_STATUSES: readonly (number | null)[] = [403, 404];
