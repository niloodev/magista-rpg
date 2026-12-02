"use client";

import { memo } from "react";

import { IMAGE_TEXTS } from "@/modules/images/images.constants";
import { ActionMenu } from "@/shared/components/molecules";

import { ImageRow } from "@/modules/images/components/molecules";
import { useImageTreeLeaf } from "./ImageTreeLeaf.hook";
import type { ImageTreeLeafProps } from "./ImageTreeLeaf.types";

export const ImageTreeLeaf = memo(function ImageTreeLeaf(props: ImageTreeLeafProps) {
  const { image, slots } = props;
  const { thumbUrl, detail, open, menu } = useImageTreeLeaf(props);
  return (
    <ImageRow
      name={image.name}
      detail={detail}
      thumbUrl={thumbUrl}
      inUse={image.usageCount > 0}
      onOpen={open}
      openLabel={`${IMAGE_TEXTS.showcase}: ${image.name}`}
      handle={slots?.handle}
      dropPosition={slots?.dropPosition ?? null}
      dimmed={slots?.dimmed ?? false}
      actions={<ActionMenu label={IMAGE_TEXTS.imageActions(image.name)} items={menu} />}
    />
  );
});
