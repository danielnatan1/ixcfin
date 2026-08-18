import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { AccessProvider } from "@/contexts/access";
import { decodeAuthToken, getAuthToken } from "@/lib/auth-token";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => {
    const user = decodeAuthToken(getAuthToken());
    if (!user) throw redirect({ to: "/auth" });
    return { user };
  },
  component: () => (
    <AccessProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </AccessProvider>
  ),
});
