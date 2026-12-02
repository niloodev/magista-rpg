"use client";

import { IMAGE_LIBRARY_MAX_BYTES, isErrorResult, type ILibraryImage } from "@magista/shared";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  IMAGE_UPLOAD_CONCURRENCY,
  IMAGE_UPLOAD_DONE_MS,
  IMAGE_UPLOAD_PROGRESS_STEP,
  IMAGE_UPLOAD_TOO_LARGE,
} from "@/modules/images/images.constants";
import type { IImageUpload } from "@/modules/images/images.types";
import { uploadLibraryImage } from "@/modules/images/services";
import { useAppStoreApi } from "@/modules/shell/store";
import { imageFileError } from "@/shared/components/molecules";
import { useStableCallback } from "@/shared/hooks";

/**
 * Upload queue of the image library: files are checked here (type and size), sent a few at a time with their
 * progress, land in the store as soon as the API answers and leave the list a few seconds after finishing
 * (failures stay until dismissed). `onUploaded` receives each image sent (to select it in a picker).
 */
export function useImageUploads(onUploaded?: (image: ILibraryImage) => void) {
  const store = useAppStoreApi();
  const [uploads, setUploads] = useState<IImageUpload[]>([]);
  const pending = useRef(new Map<string, { file: File; folderId: string | null }>());
  const queue = useRef<string[]>([]);
  const active = useRef(0);
  const mounted = useRef(true);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const controllers = useRef(new Set<AbortController>());
  const uploaded = useStableCallback((image: ILibraryImage) => onUploaded?.(image));

  useEffect(() => {
    mounted.current = true;
    const scheduled = timers.current;
    const running = controllers.current;
    return () => {
      mounted.current = false;
      for (const timer of scheduled) clearTimeout(timer);
      for (const controller of running) controller.abort();
    };
  }, []);

  const patch = useCallback((id: string, change: Partial<IImageUpload>) => {
    if (!mounted.current) return;
    setUploads((list) => list.map((item) => (item.id === id ? { ...item, ...change } : item)));
  }, []);

  const dismiss = useCallback((id: string) => {
    setUploads((list) => list.filter((item) => item.id !== id));
  }, []);

  const send = useCallback(
    async (id: string, file: File, folderId: string | null) => {
      const controller = new AbortController();
      controllers.current.add(controller);
      patch(id, { status: "sending" });
      let shown = 0;
      const result = await uploadLibraryImage(
        file,
        folderId,
        (progress) => {
          if (progress < 1 && progress - shown < IMAGE_UPLOAD_PROGRESS_STEP) return;
          shown = progress;
          patch(id, { progress });
        },
        controller.signal,
      );
      controllers.current.delete(controller);
      if (isErrorResult(result)) {
        patch(id, { status: "failed", error: result.error });
        return;
      }
      const { image, existing } = result.payload;
      store.getState().upsertLibraryImages([image]);
      patch(id, { status: existing ? "existing" : "done", progress: 1, imageId: image.id });
      if (mounted.current) uploaded(image);
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        if (mounted.current) dismiss(id);
      }, IMAGE_UPLOAD_DONE_MS);
      timers.current.add(timer);
    },
    [dismiss, patch, store, uploaded],
  );

  const pumpRef = useRef<() => void>(() => undefined);

  const pump = useCallback(() => {
    while (active.current < IMAGE_UPLOAD_CONCURRENCY && queue.current.length > 0) {
      const id = queue.current.shift() ?? "";
      const next = pending.current.get(id);
      pending.current.delete(id);
      if (!next) continue;
      active.current += 1;
      void send(id, next.file, next.folderId).finally(() => {
        active.current -= 1;
        if (mounted.current) pumpRef.current();
      });
    }
  }, [send]);

  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const addFiles = useCallback(
    (list: Iterable<File>, folderId: string | null) => {
      const added: IImageUpload[] = [];
      for (const file of list) {
        const id = crypto.randomUUID();
        const error = imageFileError(file, IMAGE_LIBRARY_MAX_BYTES, IMAGE_UPLOAD_TOO_LARGE);
        added.push({
          id,
          name: file.name,
          folderId,
          progress: 0,
          status: error ? "failed" : "queued",
          error,
          imageId: null,
        });
        if (error) continue;
        pending.current.set(id, { file, folderId });
        queue.current.push(id);
      }
      if (added.length === 0) return;
      setUploads((current) => [...added, ...current]);
      pump();
    },
    [pump],
  );

  const sending = uploads.some((item) => item.status === "queued" || item.status === "sending");

  return { uploads, sending, addFiles, dismiss };
}
