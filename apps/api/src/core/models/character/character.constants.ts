/** The raw Roll20 export stays in the database: it is large and no screen reads it. */
export const WITHOUT_LEGACY = { legacy: true } as const;

export const SUMMARY_SELECT = {
  id: true,
  name: true,
  avatarKey: true,
  artKey: true,
  figureKey: true,
  tokenStyle: true,
  showTokenName: true,
  folderId: true,
  position: true,
  sheet: true,
  sheetVersion: true,
  features: true,
  access: { select: { accountId: true }, orderBy: { createdAt: "asc" } },
} as const;
