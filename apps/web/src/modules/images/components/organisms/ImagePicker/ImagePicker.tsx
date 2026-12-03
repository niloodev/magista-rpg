"use client";

import dynamic from "next/dynamic";

import type { ImagePickerDialogProps } from "../ImagePickerDialog";

const ImagePickerDialog = dynamic(
  () => import("../ImagePickerDialog").then((module) => module.ImagePickerDialog),
  { loading: () => null },
);

/**
 * The library picker loaded on demand (its code reaches the page only when a GM first opens it). Render it
 * only while open. `loading` gives it its own Suspense boundary: without one, the first load would suspend the
 * nearest boundary above (a lazy Arena tab with the form's modal inside), and the form's modal, shown again
 * when it comes back, would land on top of the picker.
 */
export function ImagePicker(props: ImagePickerDialogProps) {
  return <ImagePickerDialog {...props} />;
}
