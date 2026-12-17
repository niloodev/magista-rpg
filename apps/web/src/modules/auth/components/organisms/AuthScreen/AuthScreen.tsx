import { LoginBackground } from "@/modules/auth/components/organisms/LoginBackground";

import type { AuthScreenProps } from "./AuthScreen.types";

export function AuthScreen({ children }: AuthScreenProps) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-void-900">
      <LoginBackground />
      <div className="relative z-20 mx-4 my-8 flex w-full max-w-[355px] flex-col items-center">
        {children}
      </div>
    </main>
  );
}
