import { memo } from "react";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { Icon } from "@/shared/components/atoms";
import { ACTION_MENU_AREA, ActionMenu } from "@/shared/components/molecules";

import { useImageFolderTileMenu } from "./ImageFolderTile.hook";
import type { ImageFolderTileProps } from "./ImageFolderTile.types";

/**
 * A folder of the library grid, as a teal folder tab over a frame with the name and how many images it holds.
 * Clicking it opens the folder.
 */
export const ImageFolderTile = memo(function ImageFolderTile({
  folder,
  summary,
  onOpen,
  menuFor,
}: ImageFolderTileProps) {
  const menu = useImageFolderTileMenu(folder, menuFor);
  return (
    <div
      {...ACTION_MENU_AREA}
      className="group relative flex flex-col pt-2.5 focus-within:z-20 hover:z-10"
    >
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 h-3 w-16 bg-teal-600/50 [clip-path:polygon(0_0,78%_0,100%_100%,0_100%)]"
      />
      <button
        type="button"
        onClick={() => onOpen(folder.id)}
        aria-label={IMAGE_TEXTS.openFolder(folder.name)}
        className="flex min-h-24 w-full cursor-pointer items-center gap-3 border border-teal-500/30 bg-gradient-to-br from-teal-900/30 to-black/50 px-3 py-3 pr-12 text-left transition-colors duration-200 hover:border-teal-400/60"
      >
        <Icon name="folder" size={26} aria-hidden="true" className="shrink-0 text-teal-300" />
        <span className="min-w-0">
          <span className="block truncate font-serif text-[15px] tracking-wide text-foreground">
            {folder.name}
          </span>
          <span className="block truncate font-sans text-xs text-muted-strong">{summary}</span>
        </span>
      </button>
      {menu && menu.length > 0 && (
        <div className="absolute top-[calc(0.625rem+0.25rem)] right-1">
          <ActionMenu label={IMAGE_TEXTS.folderActions(folder.name)} items={menu} />
        </div>
      )}
    </div>
  );
});
