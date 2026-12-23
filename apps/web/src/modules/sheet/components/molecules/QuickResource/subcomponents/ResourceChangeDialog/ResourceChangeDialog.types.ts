import type { QuickResourceProps } from "../../QuickResource.types";

export interface ResourceChangeDialogProps extends QuickResourceProps {
  onClose: () => void;
}
