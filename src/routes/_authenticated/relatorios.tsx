import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ixcListFn, type AReceberRow } from "@/lib/ixc.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, FileText } from "lucide-react";
import { formatBRL, formatDate, statusInfo } from "@/lib/format";
import { StatusBadge } from "@/components/stat-badge";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios — Navix Financeiro" }] }),
  component: RelatoriosPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>,
  notFoundComponent: () => <div className="p-6">Não encontrado.</div>,
});

type Tipo = "diario" | "mensal" | "periodo";

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function RelatoriosPage() {
  const today = new Date();
  const [tipo, setTipo] = useState<Tipo>("diario");
  const [dia, setDia] = useState(iso(today));
  const [mes, setMes] = useState(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`);
  const [from, setFrom] = useState(iso(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(iso(today));
  const [run, setRun] = useState<{ from: string; to: string } | null>(null);

  const range = useMemo(() => {
    if (tipo === "diario") return { from: dia, to: dia };
    if (tipo === "mensal") {
      const [y, m] = mes.split("-").map(Number);
      const last = new Date(y, m, 0);
      return { from: `${mes}-01`, to: iso(last) };
    }
    return { from, to };
  }, [tipo, dia, mes, from, to]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["relatorio", run],
    queryFn: () =>
      ixcListFn({
        data: {
          endpoint: "fn_areceber",
          qtype: "fn_areceber.pagamento_data",
          query: `${run!.from};${run!.to}`,
          oper: "between",
          rp: 5000,
          sortname: "fn_areceber.pagamento_data",
          sortorder: "asc",
        },
      }),
    enabled: !!run,
  });

  const rows = (data?.registros ?? []) as AReceberRow[];
  const total = rows.reduce((s, r) => s + parseFloat((r.valor_recebido || r.valor || "0").replace(",", ".")), 0);

  function exportCSV() {
    const header = ["Cliente", "Valor", "Vencimento", "Pagamento", "Situação", "Contrato"];
    const lines = rows.map((r) => [
      r.nome || "",
      (r.valor_recebido || r.valor || "").replace(".", ","),
      formatDate(r.data_vencimento),
      formatDate(r.pagamento_data || ""),
      statusInfo(r.status, r.data_vencimento).label,
      r.id_contrato || "",
    ].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"));
    const csv = "\uFEFF" + [header.join(";"), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `relatorio-${run?.from}-${run?.to}.csv`;
    a.click();
    toast.success("CSV exportado");
  }

  function exportPDF() {
    window.print();
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1>
        <p className="text-sm text-muted-foreground">Gere relatórios de recebimentos e exporte em CSV ou PDF.</p>
      </header>

      <Card className="print:hidden">
        <CardContent className="p-4 space-y-4">
          <div className="flex gap-2">
            {(["diario", "mensal", "periodo"] as const).map((t) => (
              <Button key={t} size="sm" variant={tipo === t ? "default" : "secondary"} onClick={() => setTipo(t)}>
                {t === "diario" ? "Diário" : t === "mensal" ? "Mensal" : "Período"}
              </Button>
            ))}
          </div>
          <div className="flex gap-3 flex-wrap items-end">
            {tipo === "diario" && (
              <div className="space-y-1"><Label className="text-xs">Dia</Label><Input type="date" value={dia} onChange={(e) => setDia(e.target.value)} /></div>
            )}
            {tipo === "mensal" && (
              <div className="space-y-1"><Label className="text-xs">Mês</Label><Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></div>
            )}
            {tipo === "periodo" && (
              <>
                <div className="space-y-1"><Label className="text-xs">De</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
                <div className="space-y-1"><Label className="text-xs">Até</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
              </>
            )}
            <Button onClick={() => setRun(range)}><FileText className="size-4" /> Gerar</Button>
          </div>
        </CardContent>
      </Card>

      {error && <div className="text-sm text-destructive">Falha: {(error as Error).message}</div>}

      {run && (
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recebimentos de {formatDate(run.from)} até {formatDate(run.to)}</CardTitle>
              <p className="text-sm text-muted-foreground mt-1 tabular">{rows.length} registros • Total {formatBRL(total)}</p>
            </div>
            <div className="flex gap-2 print:hidden">
              <Button variant="outline" size="sm" onClick={exportCSV} disabled={!rows.length}><Download className="size-4" /> CSV</Button>
              <Button variant="outline" size="sm" onClick={exportPDF} disabled={!rows.length}><FileText className="size-4" /> PDF</Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Vencimento</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead>Situação</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Carregando…</TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Sem dados.</TableCell></TableRow>
                ) : rows.map((r) => {
                  const s = statusInfo(r.status, r.data_vencimento);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.nome || `#${r.id_cliente}`}</TableCell>
                      <TableCell className="text-right tabular">{formatBRL(r.valor_recebido || r.valor)}</TableCell>
                      <TableCell className="tabular">{formatDate(r.data_vencimento)}</TableCell>
                      <TableCell className="tabular">{formatDate(r.pagamento_data || "")}</TableCell>
                      <TableCell><StatusBadge tone={s.tone}>{s.label}</StatusBadge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
