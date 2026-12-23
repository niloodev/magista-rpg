export interface UseArenaWorldProps {
  isGm: boolean;
  /** Whether a keyboard step of the party still waits to be sent (server answers must not pull it back). */
  isPartyPending: () => boolean;
  onAnnounce: (message: string) => void;
  onError: (message: string | null) => void;
  /** Refetches the Arena (after a refused change, so the screen matches the server again). */
  onReload: () => void;
}
