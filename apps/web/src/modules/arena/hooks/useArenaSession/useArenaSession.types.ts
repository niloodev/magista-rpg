export interface UseArenaSessionProps {
  /** Nothing loads on a phone, where the Arena shows no map. */
  desktop: boolean;
  onError: (message: string | null) => void;
}
