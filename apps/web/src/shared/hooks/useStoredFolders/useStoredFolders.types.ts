export interface UseStoredFoldersProps {
  storageKey: string;
  expandedFolderIds: string[];
  /** The tree is loaded: what is open can be saved. */
  ready: boolean;
  /** Puts the saved folders in the store (must be stable). */
  restore: (folderIds: string[]) => void;
}
