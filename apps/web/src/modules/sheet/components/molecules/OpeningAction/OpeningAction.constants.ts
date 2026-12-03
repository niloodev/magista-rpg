export const OPENING_ACTION_TEXTS = {
  spend: "Gastar",
  spendAndRoll: "Gastar e rolar",
  sent: "Na mesa",
  cost: (cost: number) => `Custa ${cost} ${cost === 1 ? "Abertura" : "Aberturas"}`,
  needs: (cost: number) => `Precisa de ${cost} ${cost === 1 ? "Abertura" : "Aberturas"}`,
  aria: (label: string, name: string) => `${label}: ${name}`,
  sentAria: (name: string) => `${name}: Abertura gasta e mostrada na mesa`,
} as const;
