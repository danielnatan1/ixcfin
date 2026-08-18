import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Receipt,
  Users,
  FileBarChart,
  LogOut,
  Wallet,
  UserCircle,
  FileText,
  Menu,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useAccess } from "@/contexts/access";
import { logoutFn } from "@/lib/auth.functions";
import { setAuthToken } from "@/lib/auth-token";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
};

// Todo usuário logado tem acesso a tudo — não há mais itens restritos por
// admin/módulo, então a navegação é a mesma para todo mundo.
const NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/pagamentos", label: "Pagamentos", icon: Receipt },
  { to: "/boletos", label: "Boletos", icon: FileText },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/relatorios", label: "Relatórios", icon: FileBarChart },
  { to: "/perfil", label: "Meu perfil", icon: UserCircle },
];

function Brand() {
  return (
    <div className="h-14 flex items-center gap-2 px-4 border-b border-sidebar-border shrink-0">
      <div className="size-8 rounded-md bg-primary/15 text-primary flex items-center justify-center">
        <Wallet className="size-4" />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold">Navix Financeiro</div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Console IXC</div>
      </div>
    </div>
  );
}

function SidebarNav({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
      {NAV.map((item) => {
        const active = pathname === item.to || pathname.startsWith(item.to + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent/50",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ onSignOut }: { onSignOut: () => void }) {
  const access = useAccess();
  return (
    <div className="p-2 border-t border-sidebar-border space-y-1 shrink-0">
      <div className="px-3 py-1.5 text-[11px] text-muted-foreground truncate" title={access.email ?? access.login}>
        {access.nome || access.login}
      </div>
      <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground" onClick={onSignOut}>
        <LogOut className="size-4" /> Sair
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    try {
      await logoutFn();
    } catch {
      // ignore — o que importa é apagar o token local
    }
    setAuthToken(null);
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col md:grid md:grid-cols-[240px_1fr] bg-background text-foreground">
      {/* Sidebar fixa — só aparece em telas médias/grandes */}
      <aside className="hidden md:flex md:flex-col border-r bg-sidebar text-sidebar-foreground">
        <Brand />
        <SidebarNav pathname={pathname} />
        <SidebarFooter onSignOut={signOut} />
      </aside>

      {/* Barra superior + menu deslizante — só em telas pequenas */}
      <header className="md:hidden h-14 flex items-center gap-2 px-3 border-b bg-sidebar text-sidebar-foreground shrink-0">
        <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
          <Menu className="size-5" />
        </Button>
        <div className="size-7 rounded-md bg-primary/15 text-primary flex items-center justify-center">
          <Wallet className="size-3.5" />
        </div>
        <span className="text-sm font-semibold">Navix Financeiro</span>
      </header>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-64 flex flex-col bg-sidebar text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          <Brand />
          <SidebarNav pathname={pathname} onNavigate={() => setMobileOpen(false)} />
          <SidebarFooter
            onSignOut={() => {
              setMobileOpen(false);
              signOut();
            }}
          />
        </SheetContent>
      </Sheet>

      <main className="min-w-0 flex-1 flex flex-col overflow-x-hidden">
        <div className="flex-1 p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}
