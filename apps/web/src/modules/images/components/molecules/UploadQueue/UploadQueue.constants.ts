import type { ImageUploadStatus } from "@/modules/images/images.types";

export const UPLOAD_BAR_CLASSES: Record<ImageUploadStatus, string> = {
  queued: "bg-white/20",
  sending: "bg-gradient-to-r from-ruby-600 to-gold-400",
  done: "bg-teal-500",
  existing: "bg-gold-400",
  failed: "bg-destructive",
};
