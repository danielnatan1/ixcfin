import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { loginFn } from "@/lib/auth.functions";
import { decodeAuthToken, getAuthToken, setAuthToken } from "@/lib/auth-token";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Entrar — Navix Financeiro" }] }),
  ssr: false,
  beforeLoad: () => {
    // Se já existe um token válido, pula direto para o dashboard.
    if (decodeAuthToken(getAuthToken())) {
      throw redirect({ to: "/dashboard", replace: true });
    }
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await loginFn({ data: { login, senha } });
      setAuthToken(res.token);
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível entrar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="size-10 rounded-md bg-primary/15 text-primary flex items-center justify-center">
            <Wallet className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Navix Financeiro</h1>
            <p className="text-xs text-muted-foreground">Console IXC Provedor</p>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Acesso</CardTitle>
            <CardDescription>Entre com o seu usuário e senha do IXC.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Usuário (e-mail no IXC)</Label>
                <Input
                  type="text"
                  autoComplete="username"
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Senha</Label>
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                />
              </div>
              <Button className="w-full" disabled={loading}>
                {loading ? "Entrando…" : "Entrar"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
