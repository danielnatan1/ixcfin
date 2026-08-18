export const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(v: number | string | null | undefined): string {
  if (v == null || v === "") return "—";
  const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v;
  if (Number.isNaN(n)) return "—";
  return BRL.format(n);
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return "—";
  const s = d.slice(0, 10);
  const [y, m, day] = s.split("-");
  if (!y || !m || !day) return d;
  return `${day}/${m}/${y}`;
}

export function formatCpfCnpj(v: string | null | undefined): string {
  if (!v) return "—";
  const digits = v.replace(/\D/g, "");
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return v;
}

export const STATUS_LABEL: Record<string, { label: string; tone: "success" | "warning" | "muted" | "destructive" | "info" }> = {
  A: { label: "Em aberto", tone: "warning" },
  R: { label: "Recebido", tone: "success" },
  C: { label: "Cancelado", tone: "muted" },
  S: { label: "Pago externo", tone: "info" },
  L: { label: "Lev. p/ caixa", tone: "info" },
  M: { label: "Movimentado", tone: "info" },
};

export function statusInfo(status: string, vencimento?: string) {
  const base = STATUS_LABEL[status] || { label: status, tone: "muted" as const };
  if (status === "A" && vencimento) {
    const due = new Date(vencimento + "T23:59:59");
    if (due < new Date()) return { label: "Vencido", tone: "destructive" as const };
  }
  return base;
}
