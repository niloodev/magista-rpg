import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Icon } from "@/shared/components/atoms";

import { UPLOAD_BAR_CLASSES } from "./UploadQueue.constants";
import type { UploadQueueProps } from "./UploadQueue.types";

/**
 * Files being sent to the library: name, a thin progress bar from ruby to gold, and the outcome (teal when
 * sent, gold when it was already there, red with the reason when it failed).
 */
export function UploadQueue({ uploads, onDismiss }: UploadQueueProps) {
  if (uploads.length === 0) return null;
  return (
    <section aria-label={IMAGE_TEXTS.uploading} className="border border-white/10 bg-black/40 p-2">
      <ul className="flex max-h-44 flex-col gap-1.5 overflow-y-auto [scrollbar-gutter:stable]">
        {uploads.map((upload) => (
          <li key={upload.id} className="flex items-center gap-2.5 px-1">
            <Icon
              name={
                upload.status === "failed"
                  ? "circle-x"
                  : upload.status === "done" || upload.status === "existing"
                    ? "circle-check"
                    : "upload"
              }
              size={14}
              aria-hidden="true"
              className={
                upload.status === "failed"
                  ? "shrink-0 text-error"
                  : upload.status === "done"
                    ? "shrink-0 text-teal-300"
                    : "shrink-0 text-gold-300"
              }
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-2 font-sans text-xs">
                <span className="truncate text-foreground" title={upload.name}>
                  {upload.name}
                </span>
                <span
                  className={`shrink-0 tabular-nums ${upload.status === "failed" ? "text-error" : "text-muted-strong"}`}
                  role={upload.status === "failed" ? "alert" : undefined}
                >
                  {upload.status === "failed"
                    ? (upload.error ?? IMAGE_TEXTS.uploadFailed)
                    : upload.status === "done"
                      ? IMAGE_TEXTS.uploadDone
                      : upload.status === "existing"
                        ? IMAGE_TEXTS.uploadExisting
                        : `${Math.round(upload.progress * 100)}%`}
                </span>
              </p>
              <span className="mt-1 block h-1 w-full bg-white/10" aria-hidden="true">
                <span
                  className={`block h-full transition-[width] duration-200 ${UPLOAD_BAR_CLASSES[upload.status]}`}
                  style={{
                    width: `${upload.status === "failed" ? 100 : Math.round(upload.progress * 100)}%`,
                  }}
                />
              </span>
            </div>
            {(upload.status === "failed" ||
              upload.status === "done" ||
              upload.status === "existing") && (
              <button
                type="button"
                onClick={() => onDismiss(upload.id)}
                aria-label={IMAGE_TEXTS.dismissUpload(upload.name)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-muted-strong hover:text-foreground"
              >
                <Icon name="x" size={14} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
