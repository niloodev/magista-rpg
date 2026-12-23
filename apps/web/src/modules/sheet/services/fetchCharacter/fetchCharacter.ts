import type { ICharacter } from "@magista/shared";

import { apiRequest, type ApiResult } from "@/core/services/http";

/**
 * Loads one character with its full sheet.
 */
export function fetchCharacter(id: string): Promise<ApiResult<ICharacter>> {
  return apiRequest<ICharacter>(`/characters/${encodeURIComponent(id)}`);
}
