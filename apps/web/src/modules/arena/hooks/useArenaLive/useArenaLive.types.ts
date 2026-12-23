import type { IArenaView } from "@magista/shared";

export interface UseArenaLiveProps {
  isGm: boolean;
  view: IArenaView | null;
  setWorldLive: (live: boolean) => Promise<void>;
  previewWorld: () => void;
  onAnnounce: (message: string) => void;
  onError: (message: string | null) => void;
}
