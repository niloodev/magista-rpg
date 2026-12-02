import type { IShowcaseDelivery, IShowcaseShown } from "@/core/controllers/showcase";

export interface IShowcaseHandlerDeps {
  onShown: (shown: IShowcaseShown) => void;
  onStopped: (stopped: IShowcaseDelivery) => void;
}
