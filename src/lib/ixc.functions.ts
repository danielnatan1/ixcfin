import { createServerFn } from "@tanstack/react-start";
import { requireIxcSession } from "@/lib/auth.functions";

export interface AReceberRow {
  id: string;
  id_cliente: string;
  nome?: string;
  cnpj_cpf?: string;
  valor: string;
  data_vencimento: string;
  pagamento_data?: string | null;
  data_emissao?: string;
  status: string; // A=aberto, R=recebido, C=cancelado, etc.
  id_contrato?: string;
  valor_recebido?: string;
  forma_pagamento?: string;
}

export interface ClienteRow {
  id: string;
  razao?: string;
  nome?: string;
  cnpj_cpf?: string;
  cpf?: string;
  cnpj?: string;
  email?: string;
  telefone_celular?: string;
  endereco?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  cep?: string;
  ativo?: string;
  data_cadastro?: string;
}

export interface ContratoRow {
  id: string;
  id_cliente: string;
  status: string;
  contrato: string;
  id_vd_contrato?: string;
  ativo?: string;
  data_ativacao?: string;
  mensalidade?: string;
}

export interface RadusuarioRow {
  id: string;
  id_cliente: string;
  login: string;
  ativo: string;
  online?: string;
  ultima_conexao_final?: string;
  ultima_conexao_inicial?: string;
}

const listInput = (i: {
  endpoint: string;
  qtype?: string;
  query?: string;
  oper?: string;
  page?: number;
  rp?: number;
  sortname?: string;
  sortorder?: "asc" | "desc";
  grid_param?: Array<{ TB: string; OP: string; P: string; C?: string; G?: string }>;
}) => i;

export const ixcListFn = createServerFn({ method: "POST" })
  .middleware([requireIxcSession])
  .inputValidator(listInput)
  .handler(async ({ data }) => {
    const { ixcList } = await import("./ixc.server");
    const { endpoint, ...rest } = data;
    return ixcList(endpoint, rest);
  });

export const ixcGetFn = createServerFn({ method: "POST" })
  .middleware([requireIxcSession])
  .inputValidator((i: { endpoint: string; id: string | number }) => i)
  .handler(async ({ data }) => {
    const { ixcGetById } = await import("./ixc.server");
    return ixcGetById(data.endpoint, data.id);
  });

// ---------------- Dashboard ----------------

export const dashboardSummaryFn = createServerFn({ method: "GET" })
  .middleware([requireIxcSession])
  .handler(async () => {
    const { ixcList } = await import("./ixc.server");

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const todayStr = `${yyyy}-${mm}-${dd}`;

    const start30 = new Date(today);
    start30.setDate(start30.getDate() - 29);
    const s30 = `${start30.getFullYear()}-${String(start30.getMonth() + 1).padStart(2, "0")}-${String(start30.getDate()).padStart(2, "0")}`;

    // Recebidos hoje
    const pagosHoje = await ixcList<AReceberRow>("fn_areceber", {
      qtype: "fn_areceber.pagamento_data",
      query: todayStr,
      oper: "=",
      rp: 500,
    }).catch(() => ({ registros: [] as AReceberRow[], page: "1", total: "0" }));

    const totalHoje = pagosHoje.registros.reduce(
      (s, r) => s + parseFloat((r.valor_recebido || r.valor || "0").replace(",", ".")),
      0,
    );

    // Vencidos
    const vencidos = await ixcList<AReceberRow>("fn_areceber", {
      qtype: "fn_areceber.data_vencimento",
      query: todayStr,
      oper: "<",
      grid_param: [{ TB: "fn_areceber.status", OP: "=", P: "A" }],
      rp: 1,
    }).catch(() => ({ registros: [], page: "1", total: "0" }));

    // Em aberto
    const abertos = await ixcList<AReceberRow>("fn_areceber", {
      qtype: "fn_areceber.status",
      query: "A",
      oper: "=",
      rp: 1,
    }).catch(() => ({ registros: [], page: "1", total: "0" }));

    // Últimos 30 dias - recebimentos
    const recebimentos30 = await ixcList<AReceberRow>("fn_areceber", {
      qtype: "fn_areceber.pagamento_data",
      query: `${s30};${todayStr}`,
      oper: "between",
      rp: 5000,
    }).catch(() => ({ registros: [] as AReceberRow[], page: "1", total: "0" }));

    const daily = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(start30);
      d.setDate(d.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      daily.set(key, 0);
    }
    for (const r of recebimentos30.registros) {
      if (!r.pagamento_data) continue;
      const key = r.pagamento_data.slice(0, 10);
      if (daily.has(key)) {
        daily.set(key, (daily.get(key) || 0) + parseFloat((r.valor_recebido || r.valor || "0").replace(",", ".")));
      }
    }

    return {
      totalRecebidoHoje: totalHoje,
      qtdPagamentosHoje: pagosHoje.registros.length,
      qtdVencidos: parseInt(vencidos.total || "0", 10),
      qtdAbertos: parseInt(abertos.total || "0", 10),
      chart: Array.from(daily.entries()).map(([date, valor]) => ({ date, valor })),
    };
  });
