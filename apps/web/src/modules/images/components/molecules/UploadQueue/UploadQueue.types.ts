import type { IImageUpload } from "@/modules/images/images.types";

export interface UploadQueueProps {
  uploads: IImageUpload[];
  onDismiss: (id: string) => void;
}
