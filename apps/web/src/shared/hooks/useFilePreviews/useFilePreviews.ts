"use client";

import { useEffect, useState } from "react";

import { filePreviewUrl } from "./useFilePreviews.utils";

/**
 * Small previews of image files (null while one is being read or cannot be decoded), in the same order.
 */
export function useFilePreviews(files: File[]): (string | null)[] {
  const [previews, setPreviews] = useState<{ files: File[]; urls: (string | null)[] }>({
    files: [],
    urls: [],
  });

  useEffect(() => {
    let active = true;
    void Promise.all(files.map(filePreviewUrl)).then((urls) => {
      if (active) setPreviews({ files, urls });
    });
    return () => {
      active = false;
    };
  }, [files]);

  return previews.files === files ? previews.urls : files.map(() => null);
}
