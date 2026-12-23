export const RESOURCE_CHANGE_QUICK_AMOUNTS = [1, 5, 10] as const;

export const RESOURCE_CHANGE_TEXTS = {
  title: (label: string) => `Dano ou cura em ${label}`,
  amount: "Quanto",
  quick: (amount: number) => `Usar ${amount}`,
  damage: "Dano",
  heal: "Cura",
  leaves: (current: number) => `fica ${current}`,
  exact: "Valor atual",
  exactHint: "Para acertar o número direto, sem dano nem cura.",
} as const;
