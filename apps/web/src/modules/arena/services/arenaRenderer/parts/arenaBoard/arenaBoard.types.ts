import type { IArenaPoint, IMoveArenaTokenInput } from "@magista/shared";
import type { Container, Graphics, Sprite, Text } from "pixi.js";

import type { ArenaPartyToken } from "@/modules/arena/services/arenaPartyToken";
import type { ArenaStatusBars } from "@/modules/arena/services/arenaStatusBars";
import type { IArenaEffectPlayer } from "@/modules/arena/services/arenaTokenEffects";
import type { ArenaTurnAura } from "@/modules/arena/services/arenaTurnAura";

import type { IArenaCamera, IArenaRenderToken } from "../../arenaRenderer.types";

export interface ITokenView {
  data: IArenaRenderToken;
  container: Container;
  shadow: Graphics;
  base: Graphics;
  ring: Graphics;
  label: Text;
  portrait: Sprite | null;
  /** Width / height of the loaded image (the shape of an isometric figure). */
  aspect: number | null;
  initial: Text | null;
  display: IArenaPoint;
  target: IArenaPoint;
  drawnKey: string;
  bars: ArenaStatusBars;
  effects: IArenaEffectPlayer[];
  hovered: boolean;
  /** When the last damage or healing animation started (a status change right after it floats no number). */
  lastEffectAt: number;
  /** A status that arrived before the hit of an incoming attacker; it shows when the hit lands. */
  pendingStatus: IArenaRenderToken["status"] | undefined;
  holdStatusUntil: number;
  /** The turn mark (floating and the energy ring), on the token whose turn it is or fading off the last one. */
  aura: ArenaTurnAura | null;
  /** The rune of the party token (world map only). */
  party: ArenaPartyToken | null;
  /** Extra scale that keeps the party token between a smallest and a largest size on screen. */
  screenScale: number;
  /** Camera scale its label was last sized for. */
  fittedScale: number;
}

export interface ICameraTween {
  from: IArenaCamera;
  to: IArenaCamera;
  start: number;
  ms: number;
  ease: (t: number) => number;
  /** Screen point whose world point glides between the two cameras (the middle of the view by default). */
  anchor: IArenaPoint;
}

export interface IDragState {
  pointerId: number;
  tokenId: string;
  /** Offset of each dragged token from the pointer, in map pixels. */
  offsets: Map<string, IArenaPoint>;
  start: IArenaPoint;
  moves: IMoveArenaTokenInput[];
  moved: boolean;
}

export interface IResizeState {
  pointerId: number;
  center: IArenaPoint;
  startDistance: number;
  sizes: Map<string, number>;
}

export interface IArenaBoardListeners {
  /** Draws a frame that was asked for. */
  onFrame: (now: number) => void;
  /** The camera moved: what follows it on screen fits again. */
  onCameraMove: () => void;
}
