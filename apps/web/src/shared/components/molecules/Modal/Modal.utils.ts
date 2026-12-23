export type CloseRequest = "ignore" | "ask" | "close";

/**
 * What Esc, the X or a click outside does: nothing while locked, a question when a draft would be lost, else close.
 */
export function closeRequest(state: {
  locked: boolean;
  keepsDraft: boolean;
  edited: boolean;
}): CloseRequest {
  if (state.locked) return "ignore";
  return state.keepsDraft && state.edited ? "ask" : "close";
}
