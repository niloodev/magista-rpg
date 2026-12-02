import type { ILibraryImage } from "@magista/shared";

export interface ISceneFormValues {
  name: string;
  /** Map chosen in the image library. */
  picked: ILibraryImage | null;
}

export interface SceneFormDialogProps {
  title: string;
  submitLabel: string;
  /** Label of the name field, or null for a map-only form. */
  nameLabel: string | null;
  initialName?: string;
  /** Shows the map field (optional when creating, required when changing the map). */
  withMap: boolean;
  mapRequired?: boolean;
  /** Path of the saved map ("/media/..."). */
  currentMapPath?: string | null;
  onSubmit: (values: ISceneFormValues) => Promise<string | null>;
  onClose: () => void;
}
