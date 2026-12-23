import { WORLD_PARTY_ID } from "@magista/shared";

import {
  ArenaWorldTransition,
  easeInFlight,
  easeOutFlight,
  type WorldFlight,
} from "@/modules/arena/services/arenaWorldTransition";

import { ARENA_PASSAGE_CAMERA } from "../../arenaRenderer.constants";
import type { ArenaSceneKind } from "../../arenaRenderer.types";
import { visibleCenterPoint, zoomAt, tweenCamera } from "../../arenaRenderer.utils";
import type { ArenaBoard } from "../arenaBoard";

/**
 * How a scene switch plays: a flight through the clouds (scene and world map trade places), only the landing (the
 * world map shown first), gathering the clouds again (a switch while they clear) or nothing new (a switch while
 * they gather: the flight lands on the newest map).
 */
type ArenaPassage = "fly" | "land" | "regather" | "continue" | null;

/**
 * The flight through the clouds when the map changes: the camera takes off, the clouds cover the switch and it
 * lands on the new map.
 */
export class ArenaPassages {
  transition: ArenaWorldTransition | null = null;
  /** Whether scene switches fly through the clouds (the players); the GM switches at once. */
  private passagesEnabled = true;

  constructor(private readonly board: ArenaBoard) {}

  /**
   * How a switch to a map of `kind` plays: every switch of map flies the camera through the clouds (up from a scene,
   * down onto a scene; entering the world map it lands pulling away from the party, leaving it it dives into the
   * party); the world map shown first lands from the clouds. A switch during a flight never cancels it: while the clouds gather it lands on the newest map,
   * and while they clear they gather again from where they are. Only for the players (the GM switches at once).
   */
  passageTo(kind: ArenaSceneKind | null): ArenaPassage {
    if (!this.passagesEnabled || kind === null) return null;
    if (this.transition) return this.transition.departing ? "regather" : "continue";
    if (this.board.sceneKind !== null) return "fly";
    if (this.board.sceneKind === null && kind === "world") return "land";
    return null;
  }

  private newTransition(flight: WorldFlight): ArenaWorldTransition {
    const transition = new ArenaWorldTransition({
      seed: this.board.effectSeed++,
      lite: this.board.options.lite,
      flight,
      size: () => this.board.viewport(),
    });
    this.transition = transition;
    const stage = this.board.app.stage;
    stage.addChildAt(transition.layer, stage.getChildIndex(this.board.uiLayer));
    return transition;
  }

  /**
   * The camera takes off: flying up (`out`) it pulls away from the middle of the view, flying down (`in`) it dives
   * toward the party token, picking up speed while the clouds thicken to white; the tokens of the next map wait
   * until the screen is white.
   */
  takeOff(flight: WorldFlight): ArenaWorldTransition {
    const focus =
      this.board.partyOnScreen() ?? visibleCenterPoint(this.board.viewport(), this.board.insets());
    const now = performance.now();
    const transition = this.newTransition(flight);
    transition.approach(focus, now);
    this.board.heldTokens = [...this.board.tokens.values()].map((view) => view.data);
    const factor = flight === "in" ? ARENA_PASSAGE_CAMERA.dive : ARENA_PASSAGE_CAMERA.rise;
    this.board.cameraTween = {
      from: { ...this.board.camera },
      to: zoomAt(this.board.camera, factor, focus),
      start: now,
      ms: transition.timing.approach,
      ease: easeInFlight,
      anchor: focus,
    };
    this.board.invalidate();
    return transition;
  }

  /**
   * A new switch while the clouds clear over the map that just landed: they thicken again from where they are and
   * the camera takes off once more from where it is (diving toward the party on the world map, pulling away from a
   * scene), so a quick back and forth reads as one continuous flight.
   */
  regather(): void {
    const transition = this.transition;
    if (!transition) return;
    const now = performance.now();
    const flight: WorldFlight = this.board.sceneKind === "world" ? "in" : "out";
    const focus =
      this.board.partyOnScreen() ?? visibleCenterPoint(this.board.viewport(), this.board.insets());
    transition.regather(flight, focus, now);
    this.board.heldTokens = [...this.board.tokens.values()].map((view) => view.data);
    this.board.cameraTween = {
      from: { ...this.board.camera },
      to: zoomAt(
        this.board.camera,
        flight === "in" ? ARENA_PASSAGE_CAMERA.dive : ARENA_PASSAGE_CAMERA.rise,
        focus,
      ),
      start: now,
      ms: transition.timing.approach,
      ease: easeInFlight,
      anchor: focus,
    };
    this.board.invalidate();
  }

  /** The world map shown first: the screen starts white and the camera lands as soon as the map is in. */
  coverForLanding(): void {
    this.newTransition("out").cover(
      visibleCenterPoint(this.board.viewport(), this.board.insets()),
      performance.now(),
    );
    this.board.heldTokens = [...this.board.tokens.values()].map((view) => view.data);
  }

  /**
   * The camera lands on the new map while the clouds thin out. Flying up onto the world map it starts close over
   * the party token and keeps pulling away until the whole world shows; flying down onto a scene it starts high
   * above it and comes down to its camera; both slow down as they arrive.
   */
  land(): void {
    const transition = this.transition;
    if (!transition) return;
    const now = performance.now();
    const target = this.board.sceneKind === "world" ? this.board.fittedCamera() : this.board.camera;
    const party =
      this.board.sceneKind === "world" ? this.board.tokens.get(WORLD_PARTY_ID) : undefined;
    const focus = party
      ? {
          x: party.target.x * target.scale + target.x,
          y: party.target.y * target.scale + target.y,
        }
      : visibleCenterPoint(this.board.viewport(), this.board.insets());
    transition.flight = this.board.sceneKind === "world" ? "out" : "in";
    const factor =
      transition.flight === "out" ? ARENA_PASSAGE_CAMERA.landAbove : ARENA_PASSAGE_CAMERA.landBelow;
    const from = zoomAt(target, factor, focus);
    this.board.camera = from;
    transition.depart(focus, now);
    this.board.cameraTween = {
      from,
      to: target,
      start: transition.departStart,
      ms: transition.timing.depart,
      ease: easeOutFlight,
      anchor: focus,
    };
    this.board.invalidate();
  }

  setPassages = (enabled: boolean): void => {
    this.passagesEnabled = enabled;
  };

  /**
   * Moves the camera tween and the cloud passage on; true while either still runs. While the clouds fill the screen
   * and the next map still loads, the old board is not drawn (the new one draws under the white, so its texture
   * reaches the GPU before it shows).
   */
  stepPassage(now: number): boolean {
    let running = false;
    const tween = this.board.cameraTween;
    if (tween) {
      const t = Math.min(Math.max((now - tween.start) / tween.ms, 0), 1);
      this.board.camera = tweenCamera(tween.from, tween.to, tween.ease(t), tween.anchor);
      if (t >= 1) {
        this.board.camera = { ...tween.to };
        this.board.cameraTween = null;
      }
      this.board.applyCamera(false);
      running = true;
    }
    const transition = this.transition;
    if (transition) {
      if (transition.step(now).done) {
        transition.destroy();
        this.transition = null;
      } else running = true;
    }
    this.board.world.visible = !(this.board.loadingMap && this.transition?.opaque);
    return running;
  }

  destroy(): void {
    this.transition?.destroy();
    this.transition = null;
  }
}
