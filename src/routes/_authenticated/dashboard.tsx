import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { dashboardSummaryFn } from "@/lib/ixc.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDownCircle, Receipt, AlertTriangle, Clock, RefreshCw } from "lucide-react";
import { formatBRL, formatDate } from "@/lib/format";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Navix Financeiro" }] }),
  component: DashboardPage,
  errorComponent: ({ error }) => <div className="p-6 text-destructive text-sm">Erro: {error.message}</div>,
  notFoundComponent: () => <div className="p-6">Não encontrado.</div>,
});

function DashboardPage() {
  const router = useRouter();

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const r = await dashboardSummaryFn();
      return r ?? { totalRecebidoHoje: 0, qtdPagamentosHoje: 0, qtdVencidos: 0, qtdAbertos: 0, chart: [] as { date: string; valor: number }[] };
    },
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
          <p className="text-sm text-muted-foreground">Atualização automática a cada 5 minutos.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => router.invalidate()} disabled={isFetching}>
          <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
        </Button>
      </header>

      {error && <div className="text-sm text-destructive">Falha ao consultar IXC: {(error as Error).message}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Recebido hoje" value={isLoading ? "…" : formatBRL(data?.totalRecebidoHoje ?? 0)} icon={ArrowDownCircle} tone="success" />
        <Stat label="Pagamentos hoje" value={isLoading ? "…" : String(data?.qtdPagamentosHoje ?? 0)} icon={Receipt} tone="info" />
        <Stat label="Vencidos" value={isLoading ? "…" : String(data?.qtdVencidos ?? 0)} icon={AlertTriangle} tone="destructive" />
        <Stat label="Em aberto" value={isLoading ? "…" : String(data?.qtdAbertos ?? 0)} icon={Clock} tone="warning" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">Recebimentos — últimos 30 dias</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <AreaChart data={data?.chart ?? []} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.75 0.18 155)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="oklch(0.75 0.18 155)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.28 0.022 250)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "oklch(0.68 0.025 250)", fontSize: 11 }}
                  tickFormatter={(d) => formatDate(d).slice(0, 5)}
                />
                <YAxis tick={{ fill: "oklch(0.68 0.025 250)", fontSize: 11 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: "oklch(0.20 0.020 250)", border: "1px solid oklch(0.28 0.022 250)", borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(d) => formatDate(d as string)}
                  formatter={(v: number) => [formatBRL(v), "Recebido"]}
                />
                <Area type="monotone" dataKey="valor" stroke="oklch(0.75 0.18 155)" strokeWidth={2} fill="url(#g1)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "success" | "info" | "warning" | "destructive";
}) {
  const toneClass = {
    success: "bg-success/15 text-success",
    info: "bg-info/15 text-info",
    warning: "bg-warning/15 text-warning",
    destructive: "bg-destructive/15 text-destructive",
  }[tone];
  return (
    <Card>
      <CardContent className="p-4 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="mt-1 text-2xl font-semibold tabular tracking-tight">{value}</div>
        </div>
        <div className={`size-10 rounded-md flex items-center justify-center ${toneClass}`}>
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}
