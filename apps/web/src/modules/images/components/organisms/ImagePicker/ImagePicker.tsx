"use client";

import dynamic from "next/dynamic";

import type { ImagePickerDialogProps } from "../ImagePickerDialog";

const ImagePickerDialog = dynamic(() =>
  import("../ImagePickerDialog").then((module) => module.ImagePickerDialog),
);

/**
 * The library picker loaded on demand (its code reaches the page only when a GM first opens it). Render it
 * only while open.
 */
export function ImagePicker(props: ImagePickerDialogProps) {
  return <ImagePickerDialog {...props} />;
}
