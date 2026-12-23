/**
 * Normalizes a login so lookups ignore case and surrounding spaces.
 */
export function toLoginKey(login: string): string {
  return login.trim().toLocaleLowerCase("pt-BR");
}
