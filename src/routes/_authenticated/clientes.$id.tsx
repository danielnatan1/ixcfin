import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ixcGetFn, ixcListFn, type AReceberRow, type ClienteRow, type ContratoRow, type RadusuarioRow } from "@/lib/ixc.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusBadge } from "@/components/stat-badge";
import { formatBRL, formatCpfCnpj, formatDate, statusInfo } from "@/lib/format";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/clientes/$id")({
  head: () => ({ meta: [{ title: "Cliente — Navix Financeiro" }] }),
  component: ClienteDetailPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>,
  notFoundComponent: () => <div className="p-6">Cliente não encontrado.</div>,
});

function ClienteDetailPage() {
  const { id } = Route.useParams();

  const cliente = useQuery({
    queryKey: ["cliente", id],
    queryFn: async () => {
      const res = await ixcListFn({
        data: {
          endpoint: "cliente",
          qtype: "cliente.id",
          query: id,
          oper: "=",
          rp: 1,
        },
      });
      const rows = (res?.registros ?? []) as ClienteRow[];
      return rows[0] || null;
    },
  });

  const contratos = useQuery({
    queryKey: ["cliente-contratos", id],
    queryFn: () =>
      ixcListFn({
        data: {
          endpoint: "cliente_contrato",
          qtype: "cliente_contrato.id_cliente",
          query: id,
          oper: "=",
          rp: 100,
        },
      }),
  });

  const financeiro = useQuery({
    queryKey: ["cliente-financeiro", id],
    queryFn: () =>
      ixcListFn({
        data: {
          endpoint: "fn_areceber",
          qtype: "fn_areceber.id_cliente",
          query: id,
          oper: "=",
          rp: 200,
          sortname: "fn_areceber.data_vencimento",
          sortorder: "desc",
        },
      }),
  });

  const radius = useQuery({
    queryKey: ["cliente-radius", id],
    queryFn: () =>
      ixcListFn({
        data: {
          endpoint: "radusuarios",
          qtype: "radusuarios.id_cliente",
          query: id,
          oper: "=",
          rp: 50,
        },
      }),
  });

  const c = cliente.data;
  const cts = (contratos.data?.registros ?? []) as ContratoRow[];
  const fin = (financeiro.data?.registros ?? []) as AReceberRow[];
  const rad = (radius.data?.registros ?? []) as RadusuarioRow[];

  const nomeCliente = c?.razao || c?.nome || fin[0]?.nome || "";
  const cpfCnpjCliente = c?.cnpj_cpf || fin[0]?.cnpj_cpf || "";

  const [contratoFiltro, setContratoFiltro] = useState<string>("all");
  const [statusFiltro, setStatusFiltro] = useState<string>("all");

  const contratosDisponiveis = useMemo(() => {
    const ids = new Set<string>();
    for (const r of fin) if (r.id_contrato) ids.add(r.id_contrato);
    for (const ct of cts) if (ct.id) ids.add(ct.id);
    return Array.from(ids).sort((a, b) => Number(a) - Number(b));
  }, [fin, cts]);

  const finFiltrado = useMemo(() => {
    return fin.filter((r) => {
      if (contratoFiltro !== "all" && (r.id_contrato || "") !== contratoFiltro) return false;
      if (statusFiltro !== "all") {
        if (statusFiltro === "V") {
          // Vencidos: status A e vencimento < hoje
          const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
          const venc = new Date(r.data_vencimento);
          if (!(r.status === "A" && venc < hoje)) return false;
        } else if (r.status !== statusFiltro) return false;
      }
      return true;
    });
  }, [fin, contratoFiltro, statusFiltro]);

  const billValue = (r: AReceberRow) => {
    const vr = parseFloat((r.valor_recebido || "0").replace(",", "."));
    return vr > 0 ? vr : parseFloat((r.valor || "0").replace(",", "."));
  };
  const totalFiltrado = finFiltrado.reduce((s, r) => s + billValue(r), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm"><Link to="/clientes"><ArrowLeft className="size-4" /> Voltar</Link></Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-xl">{nomeCliente || (cliente.isLoading ? "Carregando…" : `Cliente #${id}`)}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Código #{id}
                {cpfCnpjCliente ? <> • {formatCpfCnpj(cpfCnpjCliente)}</> : null}
              </p>
            </div>
            {c && (c.ativo === "S" ? <StatusBadge tone="success">Ativo</StatusBadge> : <StatusBadge tone="muted">Inativo</StatusBadge>)}
          </div>
        </CardHeader>
        {(() => {
          const items: { label: string; value: string }[] = [];
          if (c?.email) items.push({ label: "Email", value: c.email });
          if (c?.telefone_celular) items.push({ label: "Celular", value: c.telefone_celular });
          const endereco = [c?.endereco, c?.numero, c?.bairro].filter(Boolean).join(", ");
          if (endereco) items.push({ label: "Endereço", value: endereco });
          const cidade = [c?.cidade, c?.uf].filter(Boolean).join(" / ");
          if (cidade) items.push({ label: "Cidade/UF", value: cidade });
          if (!items.length) return null;
          return (
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              {items.map((i) => <Info key={i.label} label={i.label} value={i.value} />)}
            </CardContent>
          );
        })()}
      </Card>

      <Tabs defaultValue="fin">
        <TabsList>
          <TabsTrigger value="fin">Financeiro ({fin.length})</TabsTrigger>
          <TabsTrigger value="ct">Contratos ({cts.length})</TabsTrigger>
          <TabsTrigger value="pp">PPPoE ({rad.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="fin">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Contrato</div>
                  <Select value={contratoFiltro} onValueChange={setContratoFiltro}>
                    <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os contratos</SelectItem>
                      {contratosDisponiveis.map((cid) => (
                        <SelectItem key={cid} value={cid}>Contrato #{cid}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Situação</div>
                  <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                    <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      <SelectItem value="A">Em aberto</SelectItem>
                      <SelectItem value="V">Vencidos</SelectItem>
                      <SelectItem value="R">Recebidos</SelectItem>
                      <SelectItem value="C">Cancelados</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="ml-auto text-sm text-muted-foreground">
                  {finFiltrado.length} de {fin.length} • <span className="text-foreground font-medium tabular">{formatBRL(totalFiltrado)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="mt-3"><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Contrato</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {financeiro.isLoading ? <Loading cols={5}/> : finFiltrado.length === 0 ? <Empty cols={5}/> :
                  finFiltrado.map((r) => {
                    const s = statusInfo(r.status, r.data_vencimento);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="text-right tabular">{formatBRL(billValue(r))}</TableCell>
                        <TableCell className="tabular">{formatDate(r.data_vencimento)}</TableCell>
                        <TableCell className="tabular">{formatDate(r.pagamento_data || "")}</TableCell>
                        <TableCell><StatusBadge tone={s.tone}>{s.label}</StatusBadge></TableCell>
                        <TableCell className="tabular text-muted-foreground">{r.id_contrato || "—"}</TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="ct">
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Nº</TableHead><TableHead>Status</TableHead><TableHead>Ativo</TableHead><TableHead>Ativação</TableHead><TableHead className="text-right">Mensalidade</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {contratos.isLoading ? <Loading cols={5}/> : cts.length === 0 ? <Empty cols={5}/> :
                  cts.map((ct) => (
                    <TableRow key={ct.id}>
                      <TableCell className="tabular font-medium">#{ct.id}</TableCell>
                      <TableCell>{ct.status || "—"}</TableCell>
                      <TableCell>{ct.ativo === "S" ? <StatusBadge tone="success">Ativo</StatusBadge> : <StatusBadge tone="muted">{ct.ativo || "—"}</StatusBadge>}</TableCell>
                      <TableCell className="tabular">{formatDate(ct.data_ativacao)}</TableCell>
                      <TableCell className="text-right tabular">{formatBRL(ct.mensalidade)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="pp">
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Login</TableHead><TableHead>Ativo</TableHead><TableHead>Online</TableHead><TableHead>Última conexão</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {radius.isLoading ? <Loading cols={4}/> : rad.length === 0 ? <Empty cols={4}/> :
                  rad.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono">{r.login}</TableCell>
                      <TableCell>{r.ativo === "S" ? <StatusBadge tone="success">Ativo</StatusBadge> : <StatusBadge tone="muted">Inativo</StatusBadge>}</TableCell>
                      <TableCell>{r.online === "S" ? <StatusBadge tone="success">Online</StatusBadge> : <StatusBadge tone="muted">Offline</StatusBadge>}</TableCell>
                      <TableCell className="tabular">{formatDate(r.ultima_conexao_final)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5">{value || "—"}</div>
    </div>
  );
}
function Loading({ cols }: { cols: number }) { return <TableRow><TableCell colSpan={cols} className="text-center text-muted-foreground py-8">Carregando…</TableCell></TableRow>; }
function Empty({ cols }: { cols: number }) { return <TableRow><TableCell colSpan={cols} className="text-center text-muted-foreground py-8">Sem registros.</TableCell></TableRow>; }
