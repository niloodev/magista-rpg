/** Waits before each new try to read which sheets a player may follow, when the database fails. */
export const ACCESS_RETRY_DELAYS_MS = [500, 2000, 5000];

export const ROLL_BURST_LIMIT = 6;

export const ROLL_BURST_WINDOW_MS = 5000;

export const ROLL_THROTTLED_ERROR = "Calma! Muitas rolagens seguidas. Espere alguns segundos.";

export const ARENA_MOVE_LIMIT = 12;

export const ARENA_MOVE_WINDOW_MS = 1000;

export const ARENA_THROTTLED_ERROR = "Calma! Muitos movimentos seguidos.";

export const ARENA_CHANGE_THROTTLED_ERROR =
  "Calma! Muitas mudanças seguidas. Espere alguns segundos.";

export const ARENA_TURN_LIMIT = 12;

export const ARENA_TURN_WINDOW_MS = 5000;

export const ARENA_TURN_THROTTLED_ERROR =
  "Calma! Muitas mudanças na ordem de turnos seguidas. Espere alguns segundos.";

export const ARENA_WORLD_PAINT_LIMIT = 24;

export const ARENA_WORLD_PAINT_WINDOW_MS = 1000;

export const ARENA_WORLD_PAINT_THROTTLED_ERROR = "Calma! Pincel rápido demais.";

/** Shortest time between two broadcasts of the world map fog while the GM paints. */
export const FOG_BROADCAST_MS = 300;
