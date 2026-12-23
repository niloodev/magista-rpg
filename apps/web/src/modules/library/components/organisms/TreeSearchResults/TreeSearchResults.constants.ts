import type { ITreeLeafSlots } from "../FolderTree";

/** A search result is only opened and acted on: nothing to drag. */
export const RESULT_SLOTS: ITreeLeafSlots = { handle: null, dropPosition: null, dimmed: false };
