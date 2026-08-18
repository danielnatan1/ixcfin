import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccess } from "@/contexts/access";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({ meta: [{ title: "Meu perfil — Navix Financeiro" }] }),
  component: PerfilPage,
});

function PerfilPage() {
  const access = useAccess();

  return (
    <div className="max-w-xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Meu perfil</h1>
        <p className="text-sm text-muted-foreground">
          Dados vindos diretamente do IXC. Nome, e-mail e senha são gerenciados por lá.
        </p>
      </header>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Dados da conta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={access.nome} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Usuário / e-mail</Label>
            <Input value={access.email ?? access.login} disabled />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
