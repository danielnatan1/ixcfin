import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ixcListFn, type AReceberRow, type ClienteRow, type ContratoRow } from "@/lib/ixc.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatBRL, formatDate } from "@/lib/format";
import { RefreshCw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/boletos")({
  head: () => ({ meta: [{ title: "Boletos — Navix Financeiro" }] }),
  component: BoletosPage,
  errorComponent: ({ error }) => (
    <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>
  ),
  notFoundComponent: () => <div className="p-6">Não encontrado.</div>,
});

type StatusFilter = "todos" | "abertos" | "vencidos";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function monthRange(ym: string) {
  const [y, m] = ym.split("-").map((v) => parseInt(v, 10));
  const start = `${y}-${pad(m)}-01`;
  const last = new Date(y, m, 0).getDate();
  const end = `${y}-${pad(m)}-${pad(last)}`;
  return { start, end };
}

function buildMonthOptions(): { value: string; label: string }[] {
  const now = new Date();
  const opts: { value: string; label: string }[] = [];
  // 12 months back, 3 forward
  for (let i = -12; i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const label = d
      .toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      .replace(/^./, (c) => c.toUpperCase());
    opts.push({ value, label });
  }
  return opts.reverse();
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function BoletosPage() {
  const monthOptions = useMemo(buildMonthOptions, []);
  const now = new Date();
  const [status, setStatus] = useState<StatusFilter>("todos");
  const [month, setMonth] = useState<string>(
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}`,
  );

  const range = useMemo(() => monthRange(month), [month]);
  const today = todayIso();

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["boletos", month, status],
    queryFn: async () => {
      const grid_param: Array<{ TB: string; OP: string; P: string }> = [];
      if (status === "abertos" || status === "vencidos") {
        grid_param.push({ TB: "fn_areceber.status", OP: "=", P: "A" });
      }
      return ixcListFn({
        data: {
          endpoint: "fn_areceber",
          qtype: "fn_areceber.data_vencimento",
          query: `${range.start};${range.end}`,
          oper: "between",
          grid_param,
          rp: 1000,
          sortname: "fn_areceber.data_vencimento",
          sortorder: "asc",
        },
      });
    },
    refetchOnWindowFocus: false,
  });

  const rawRows = (data?.registros ?? []) as AReceberRow[];

  const rows = useMemo(() => {
    if (status === "vencidos") {
      return rawRows.filter((r) => r.status === "A" && r.data_vencimento < today);
    }
    if (status === "abertos") {
      return rawRows.filter((r) => r.status === "A" && r.data_vencimento >= today);
    }
    return rawRows;
  }, [rawRows, status, today]);

  const clienteIds = useMemo(
    () => Array.from(new Set(rows.map((r) => r.id_cliente).filter(Boolean))),
    [rows],
  );

  const { data: clientesData } = useQuery({
    queryKey: ["boletos-clientes", clienteIds],
    enabled: clienteIds.length > 0,
    retry: 1,
    queryFn: async () => {
      try {
        return await ixcListFn({
          data: {
            endpoint: "cliente",
            qtype: "cliente.id",
            query: clienteIds.join(","),
            oper: "in",
            rp: clienteIds.length,
          },
        });
      } catch {
        return { page: "1", total: "0", registros: [] };
      }
    },
  });

  const clienteMap = useMemo(() => {
    const m = new Map<string, ClienteRow>();
    for (const c of (clientesData?.registros ?? []) as ClienteRow[]) m.set(c.id, c);
    return m;
  }, [clientesData]);

  const contratoIds = useMemo(
    () => Array.from(new Set(rows.map((r) => r.id_contrato).filter(Boolean) as string[])),
    [rows],
  );

  const { data: contratosData } = useQuery({
    queryKey: ["boletos-contratos", contratoIds],
    enabled: contratoIds.length > 0,
    retry: 1,
    queryFn: async () => {
      try {
        return await ixcListFn({
          data: {
            endpoint: "cliente_contrato",
            qtype: "cliente_contrato.id",
            query: contratoIds.join(","),
            oper: "in",
            rp: contratoIds.length,
          },
        });
      } catch {
        return { page: "1", total: "0", registros: [] };
      }
    },
  });

  const contratoMap = useMemo(() => {
    const m = new Map<string, ContratoRow>();
    for (const c of (contratosData?.registros ?? []) as ContratoRow[]) m.set(c.id, c);
    return m;
  }, [contratosData]);

  const total = rows.reduce(
    (s, r) => s + parseFloat((r.valor || "0").replace(",", ".")),
    0,
  );

  function badgeFor(r: AReceberRow) {
    if (r.status === "R") {
      return (
        <Badge className="bg-success/20 text-success border border-success/30 hover:bg-success/20">
          Recebido
        </Badge>
      );
    }
    if (r.status === "C") {
      return (
        <Badge variant="secondary" className="border">
          Cancelado
        </Badge>
      );
    }
    if (r.status === "A" && r.data_vencimento < today) {
      return (
        <Badge className="bg-destructive/20 text-destructive border border-destructive/40 hover:bg-destructive/20">
          Vencido
        </Badge>
      );
    }
    if (r.status === "A") {
      return (
        <Badge className="bg-warning/20 text-warning border border-warning/40 hover:bg-warning/20">
          Em aberto
        </Badge>
      );
    }
    return <Badge variant="secondary">{r.status}</Badge>;
  }

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Boletos</h1>
          <p className="text-sm text-muted-foreground">
            Filtre os boletos por situação e mês de vencimento.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </header>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] items-end">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Status do boleto
              </Label>
              <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="abertos">Em aberto</SelectItem>
                  <SelectItem value="vencidos">Vencidos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                Mês de vencimento
              </Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-between border-t pt-3 text-sm">
            <div className="text-muted-foreground">{rows.length} boletos</div>
            <div className="tabular">
              Total:{" "}
              <strong className="text-foreground">{formatBRL(total)}</strong>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="text-sm text-destructive">
          Falha: {(error as Error).message}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Contrato</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    Carregando…
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    Nenhum boleto encontrado para os filtros selecionados.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => {
                  const nome =
                    r.nome || clienteMap.get(r.id_cliente)?.razao || `#${r.id_cliente}`;
                  const contrato = r.id_contrato
                    ? contratoMap.get(r.id_contrato)?.contrato
                      ? `${contratoMap.get(r.id_contrato)?.contrato} (#${r.id_contrato})`
                      : `Contrato #${r.id_contrato}`
                    : "—";
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{nome}</TableCell>
                      <TableCell className="tabular text-muted-foreground">{contrato}</TableCell>
                      <TableCell className="text-right tabular">
                        {formatBRL(r.valor)}
                      </TableCell>
                      <TableCell className="tabular">
                        {formatDate(r.data_vencimento)}
                      </TableCell>

                      <TableCell>{badgeFor(r)}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
