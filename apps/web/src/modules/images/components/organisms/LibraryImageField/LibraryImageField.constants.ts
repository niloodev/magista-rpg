import type { ImageFieldShape } from "@/shared/components/molecules";

export const FIELD_PREVIEW_CLASSES: Record<ImageFieldShape, string> = {
  circle:
    "m-1 h-24 w-24 rounded-full ring-2 ring-primary/50 ring-offset-2 ring-offset-void-900 bg-void-700",
  portrait: "h-36 w-24 border border-primary/40 bg-void-800",
  landscape: "h-24 w-36 border border-primary/40 bg-void-800",
  figure: "h-36 w-28 border border-primary/40 magista-checker",
};

export const FIELD_IMAGE_FIT: Record<ImageFieldShape, string> = {
  circle: "object-cover",
  portrait: "object-contain",
  landscape: "object-cover",
  figure: "object-contain",
};

export const FIELD_TEXTS = {
  choose: "Escolher imagem",
  change: "Trocar imagem",
  remove: "Remover",
  undo: "Desfazer",
  empty: "Nenhuma imagem",
  current: "Imagem atual",
  removed: "Será removida ao salvar.",
  drop: "ou arraste um arquivo aqui",
  dropActive: "Solte para enviar à biblioteca",
  sending: (percent: number) => `Enviando para a biblioteca · ${percent}%`,
  preview: (label: string) => `Prévia: ${label}`,
} as const;
