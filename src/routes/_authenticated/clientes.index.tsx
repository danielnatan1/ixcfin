import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ixcListFn, type ClienteRow } from "@/lib/ixc.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search } from "lucide-react";
import { formatCpfCnpj } from "@/lib/format";
import { StatusBadge } from "@/components/stat-badge";

export const Route = createFileRoute("/_authenticated/clientes/")({
  head: () => ({ meta: [{ title: "Clientes — Navix Financeiro" }] }),
  component: ClientesPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>,
  notFoundComponent: () => <div className="p-6">Não encontrado.</div>,
});

function ClientesPage() {
  const [field, setField] = useState<"razao" | "cnpj_cpf" | "id">("razao");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<{ field: string; query: string } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["clientes", submitted],
    queryFn: () =>
      ixcListFn({
        data: {
          endpoint: "cliente",
          qtype: `cliente.${submitted!.field}`,
          query: submitted!.query,
          oper: submitted!.field === "id" ? "=" : "L",
          rp: 100,
          sortname: "cliente.razao",
          sortorder: "asc",
        },
      }),
    enabled: !!submitted && submitted.query.length > 0,
  });

  const rows = (data?.registros ?? []) as ClienteRow[];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
        <p className="text-sm text-muted-foreground">Busque por nome, CPF/CNPJ ou código.</p>
      </header>

      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); setSubmitted({ field, query: query.trim() }); }}
            className="flex gap-2 flex-wrap"
          >
            <div className="flex rounded-md border bg-input/30">
              {(["razao", "cnpj_cpf", "id"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setField(f)}
                  className={`px-3 py-2 text-xs uppercase tracking-wider transition-colors ${field === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {f === "razao" ? "Nome" : f === "cnpj_cpf" ? "CPF/CNPJ" : "Código"}
                </button>
              ))}
            </div>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={field === "razao" ? "Ex: João da Silva" : field === "cnpj_cpf" ? "Somente números" : "ID"}
              className="flex-1 min-w-[240px]"
            />
            <Button type="submit"><Search className="size-4" /> Buscar</Button>
          </form>
        </CardContent>
      </Card>

      {error && <div className="text-sm text-destructive">Falha: {(error as Error).message}</div>}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nome / Razão</TableHead>
                <TableHead>CPF/CNPJ</TableHead>
                <TableHead>Cidade/UF</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!submitted ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Use a busca acima para localizar um cliente.</TableCell></TableRow>
              ) : isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Carregando…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum cliente encontrado.</TableCell></TableRow>
              ) : (
                rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="tabular text-muted-foreground">#{c.id}</TableCell>
                    <TableCell className="font-medium">{c.razao}</TableCell>
                    <TableCell className="tabular">{formatCpfCnpj(c.cnpj_cpf)}</TableCell>
                    <TableCell>{[c.cidade, c.uf].filter(Boolean).join(" / ") || "—"}</TableCell>
                    <TableCell>
                      {c.ativo === "S" ? <StatusBadge tone="success">Ativo</StatusBadge> : <StatusBadge tone="muted">Inativo</StatusBadge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/clientes/$id" params={{ id: c.id }}>Abrir</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
