import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ixcListFn, type AReceberRow, type ClienteRow } from "@/lib/ixc.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/stat-badge";
import { formatBRL, formatCpfCnpj, formatDate, statusInfo } from "@/lib/format";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/pagamentos")({
  head: () => ({ meta: [{ title: "Pagamentos — Navix Financeiro" }] }),
  component: PagamentosPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>,
  notFoundComponent: () => <div className="p-6">Não encontrado.</div>,
});

type Preset = "hoje" | "ontem" | "7d" | "30d" | "mes" | "vencidos" | "abertos" | "custom";

function isoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getRange(preset: Preset, custom: { from: string; to: string }) {
  const today = new Date();
  const fmt = isoDate;
  if (preset === "hoje") return { field: "data_pagamento", from: fmt(today), to: fmt(today) };
  if (preset === "ontem") {
    const y = new Date(today); y.setDate(y.getDate() - 1);
    return { field: "data_pagamento", from: fmt(y), to: fmt(y) };
  }
  if (preset === "7d") {
    const s = new Date(today); s.setDate(s.getDate() - 6);
    return { field: "data_pagamento", from: fmt(s), to: fmt(today) };
  }
  if (preset === "30d") {
    const s = new Date(today); s.setDate(s.getDate() - 29);
    return { field: "data_pagamento", from: fmt(s), to: fmt(today) };
  }
  if (preset === "mes") {
    const s = new Date(today.getFullYear(), today.getMonth(), 1);
    return { field: "data_pagamento", from: fmt(s), to: fmt(today) };
  }
  if (preset === "vencidos") return { field: "vencidos", from: "", to: fmt(today) };
  if (preset === "abertos") return { field: "abertos", from: "", to: "" };
  return { field: "data_pagamento", from: custom.from, to: custom.to };
}

const PRESETS: { id: Preset; label: string }[] = [
  { id: "hoje", label: "Pagos hoje" },
  { id: "ontem", label: "Pagos ontem" },
  { id: "7d", label: "Últimos 7 dias" },
  { id: "30d", label: "Últimos 30 dias" },
  { id: "mes", label: "Este mês" },
  { id: "vencidos", label: "Vencidos" },
  { id: "abertos", label: "Em aberto" },
];

function PagamentosPage() {
  const [preset, setPreset] = useState<Preset>("hoje");
  const [custom, setCustom] = useState({ from: isoDate(new Date()), to: isoDate(new Date()) });
  const range = useMemo(() => getRange(preset, custom), [preset, custom]);

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["pagamentos", preset, range],
    queryFn: async () => {
      if (range.field === "vencidos") {
        return ixcListFn({
          data: {
            endpoint: "fn_areceber",
            qtype: "fn_areceber.data_vencimento",
            query: range.to,
            oper: "<",
            grid_param: [{ TB: "fn_areceber.status", OP: "=", P: "A" }],
            rp: 500,
            sortname: "fn_areceber.data_vencimento",
            sortorder: "asc",
          },
        });
      }
      if (range.field === "abertos") {
        return ixcListFn({
          data: {
            endpoint: "fn_areceber",
            qtype: "fn_areceber.status",
            query: "A",
            oper: "=",
            rp: 500,
            sortname: "fn_areceber.data_vencimento",
            sortorder: "asc",
          },
        });
      }
      return ixcListFn({
        data: {
          endpoint: "fn_areceber",
          qtype: "fn_areceber.pagamento_data",
          query: range.from === range.to ? range.from : `${range.from};${range.to}`,
          oper: range.from === range.to ? "=" : "between",
          rp: 500,
          sortname: "fn_areceber.pagamento_data",
          sortorder: "desc",
        },
      });
    },
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const rawRows = (data?.registros ?? []) as AReceberRow[];

  const clienteIds = useMemo(() => {
    const ids = Array.from(new Set(rawRows.map((r) => r.id_cliente).filter(Boolean)));
    return ids;
  }, [rawRows]);

  const { data: clientesData } = useQuery({
    queryKey: ["clientes-by-ids", clienteIds],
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
      } catch (err) {
        console.warn("Falha ao complementar CPF/CNPJ dos clientes", err);
        return { page: "1", total: "0", registros: [] };
      }
    },
  });

  const clienteMap = useMemo(() => {
    const m = new Map<string, ClienteRow>();
    for (const c of (clientesData?.registros ?? []) as ClienteRow[]) m.set(c.id, c);
    return m;
  }, [clientesData]);

  const rows: AReceberRow[] = useMemo(
    () =>
      rawRows.map((r) => {
        if (r.cnpj_cpf && r.nome) return r;
        const c = clienteMap.get(r.id_cliente);
        return {
          ...r,
          nome: r.nome || c?.razao,
          cnpj_cpf: r.cnpj_cpf || c?.cnpj_cpf,
        };
      }),
    [rawRows, clienteMap],
  );

  const total = rows.reduce((s, r) => s + parseFloat((r.valor_recebido || r.valor || "0").replace(",", ".")), 0);

  function exportCSV() {
    const header = ["Cliente", "CPF/CNPJ", "Valor", "Vencimento", "Pagamento", "Situação", "Contrato"];
    const lines = rows.map((r) => {
      const s = statusInfo(r.status, r.data_vencimento);
      return [r.nome || "", r.cnpj_cpf || "", (r.valor_recebido || r.valor || "").replace(".", ","), formatDate(r.data_vencimento), formatDate(r.pagamento_data || ""), s.label, r.id_contrato || ""]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(";");
    });
    const csv = "\uFEFF" + [header.join(";"), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pagamentos-${Date.now()}.csv`;
    a.click();
    toast.success("CSV exportado");
  }

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pagamentos</h1>
          <p className="text-sm text-muted-foreground">Consulta de contas a receber e recebidos.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCSV} disabled={!rows.length}>
            <Download className="size-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </header>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant={preset === p.id ? "default" : "secondary"}
                onClick={() => setPreset(p.id)}
              >
                {p.label}
              </Button>
            ))}
            <Button size="sm" variant={preset === "custom" ? "default" : "outline"} onClick={() => setPreset("custom")}>
              Personalizado
            </Button>
          </div>
          {preset === "custom" && (
            <div className="flex gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">De</Label>
                <Input type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Até</Label>
                <Input type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
              </div>
            </div>
          )}
          <div className="flex justify-between border-t pt-3 text-sm">
            <div className="text-muted-foreground">{rows.length} registros</div>
            <div className="tabular">Total: <strong className="text-foreground">{formatBRL(total)}</strong></div>
          </div>
        </CardContent>
      </Card>

      {error && <div className="text-sm text-destructive">Falha: {(error as Error).message}</div>}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>CPF/CNPJ</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Contrato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Carregando…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhum registro.</TableCell></TableRow>
              ) : (
                rows.map((r) => {
                  const s = statusInfo(r.status, r.data_vencimento);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.nome || `#${r.id_cliente}`}</TableCell>
                      <TableCell className="tabular">{formatCpfCnpj(r.cnpj_cpf)}</TableCell>
                      <TableCell className="text-right tabular">{formatBRL(r.valor_recebido || r.valor)}</TableCell>
                      <TableCell className="tabular">{formatDate(r.data_vencimento)}</TableCell>
                      <TableCell className="tabular">{formatDate(r.pagamento_data || "")}</TableCell>
                      <TableCell><StatusBadge tone={s.tone}>{s.label}</StatusBadge></TableCell>
                      <TableCell className="tabular text-muted-foreground">{r.id_contrato || "—"}</TableCell>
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
