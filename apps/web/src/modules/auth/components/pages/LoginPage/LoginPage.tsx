"use client";

import { AuthScreen, LoginPanel } from "@/modules/auth/components/organisms";

import { useLoginPage } from "./LoginPage.hook";

export function LoginPage() {
  useLoginPage();
  return (
    <AuthScreen>
      <LoginPanel />
    </AuthScreen>
  );
}
