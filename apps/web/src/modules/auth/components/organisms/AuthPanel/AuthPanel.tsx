import Image from "next/image";
import Link from "next/link";

import { Text } from "@/shared/components/atoms";
import { Panel } from "@/shared/components/molecules";

import { LOGIN_LINK } from "./AuthPanel.constants";
import type { AuthPanelProps } from "./AuthPanel.types";
import { focusOnMount } from "./AuthPanel.utils";

export function AuthPanel({
  title,
  description,
  children,
  focusTitle = false,
  link = LOGIN_LINK,
}: AuthPanelProps) {
  return (
    <Panel variant="glass" brackets className="w-full">
      <div className="relative z-10 px-9 pt-8 pb-6">
        <div className="flex justify-center">
          <Image
            src="/logo.webp"
            alt="Magista"
            width={120}
            height={120}
            priority
            className="animate-title-pulse h-[120px] w-[120px] object-contain select-none"
          />
        </div>
        <h1
          ref={focusTitle ? focusOnMount : undefined}
          tabIndex={focusTitle ? -1 : undefined}
          className="mt-3 text-center font-serif text-2xl text-foreground"
        >
          {title}
        </h1>
        <Text className="mt-2 mb-6 text-center">{description}</Text>
        {children}
        <div className="mt-4 flex justify-center">
          <Link
            href={link.href}
            className="inline-flex min-h-11 items-center font-sans text-sm text-accent-text underline-offset-4 hover:underline"
          >
            {link.label}
          </Link>
        </div>
      </div>
    </Panel>
  );
}
