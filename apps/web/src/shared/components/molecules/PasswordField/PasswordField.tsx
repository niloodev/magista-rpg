"use client";

import { Icon, Input } from "@/shared/components/atoms";

import { usePasswordField } from "./PasswordField.hook";
import type { PasswordFieldProps } from "./PasswordField.types";

export function PasswordField({ className, ...props }: PasswordFieldProps) {
  const { visible, toggleVisible } = usePasswordField();
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        className={`pr-11 ${className ?? ""}`}
        {...props}
      />
      <button
        type="button"
        onClick={toggleVisible}
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-muted-strong transition-colors duration-200 hover:text-foreground focus-visible:outline-offset-[-2px]"
      >
        <Icon name={visible ? "eye-off" : "eye"} size={18} />
      </button>
    </div>
  );
}
