"use client";

import { Button, Icon } from "@/shared/components/atoms";

import { MODAL_DISCARD_TEXTS, MODAL_SIZES } from "./Modal.constants";
import { useModal } from "./Modal.hook";
import type { ModalProps } from "./Modal.types";

export function Modal(props: ModalProps) {
  const { open, title, description, size = "md", children, footer, locked } = props;
  const {
    dialogRef,
    titleId,
    descriptionId,
    asking,
    requestClose,
    onKeepEditing,
    onDiscard,
    onCancel,
    onNativeClose,
    onInput,
    onPointerDown,
    onBackdropClick,
  } = useModal(props);
  return (
    <>
      <dialog
        ref={dialogRef}
        onCancel={onCancel}
        onClose={onNativeClose}
        onInput={onInput}
        onPointerDown={onPointerDown}
        onClick={onBackdropClick}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`m-auto max-h-[92vh] max-w-none overflow-x-hidden border border-primary/50 bg-void-800 p-0 text-foreground shadow-[0_0_60px_rgba(218,32,84,0.3)] backdrop:bg-black/80 backdrop:backdrop-blur-sm open:animate-pop-in ${MODAL_SIZES[size]}`}
      >
        {open && (
          <div className="flex max-h-[92vh] flex-col">
            <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
              <div>
                <h2 id={titleId} className="font-serif text-xl text-foreground">
                  {title}
                </h2>
                {description && (
                  <p id={descriptionId} className="mt-1 font-sans text-sm text-muted-strong">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={requestClose}
                disabled={locked}
                aria-label="Fechar"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-muted-strong transition-colors not-disabled:hover:text-foreground disabled:opacity-40"
              >
                <Icon name="x" size={20} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 py-5">
              {children}
            </div>
            {footer && (
              <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 bg-black/30 px-5 py-4">
                {footer}
              </footer>
            )}
          </div>
        )}
      </dialog>
      {asking && (
        <Modal
          open
          onClose={onKeepEditing}
          title={MODAL_DISCARD_TEXTS.title}
          size="sm"
          footer={
            <>
              <Button variant="ghost" size="sm" onClick={onKeepEditing} data-autofocus>
                {MODAL_DISCARD_TEXTS.keep}
              </Button>
              <Button variant="destructive" size="sm" onClick={onDiscard}>
                {MODAL_DISCARD_TEXTS.discard}
              </Button>
            </>
          }
        >
          <p className="font-sans text-[15px] leading-relaxed text-muted-strong">
            {MODAL_DISCARD_TEXTS.message}
          </p>
        </Modal>
      )}
    </>
  );
}
