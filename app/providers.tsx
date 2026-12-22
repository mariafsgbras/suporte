'use client';

import { SessionProvider } from "next-auth/react";
import { SessaoGuard } from "@/components/SessaoGuard";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SessaoGuard />
      {children}
    </SessionProvider>
  );
}
