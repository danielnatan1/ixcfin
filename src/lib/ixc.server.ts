// Server-only IXC Provedor API client. NEVER import from client code.
// All credentials read from environment secrets.

const DEFAULT_BASE = "https://navixtelecom.com.br/webservice/v1/";

function getConfig() {
  // O Vite usa import.meta.env em vez de process.env
  const baseUrl = (import.meta.env.VITE_IXC_BASE_URL || process.env.IXC_BASE_URL || DEFAULT_BASE).replace(/\/?$/, "/");
  const token = import.meta.env.VITE_IXC_TOKEN || process.env.IXC_TOKEN;

  if (!token) throw new Error("IXC_TOKEN não configurado no servidor.");
  return { baseUrl, token };
}

export interface IxcListParams {
  qtype?: string;
  query?: string;
  oper?: string;
  page?: number;
  rp?: number;
  sortname?: string;
  sortorder?: "asc" | "desc";
  grid_param?: Array<{ TB: string; OP: string; P: string; C?: string; G?: string }>;
}

export interface IxcListResponse<T = any> {
  page: string;
  total: string;
  registros: T[];
  type?: string;
}

export async function ixcList<T = any>(
  endpoint: string,
  params: IxcListParams = {},
): Promise<IxcListResponse<T>> {
  const { baseUrl, token } = getConfig();
  const url = baseUrl + endpoint.replace(/^\//, "");
  const betweenParts =
    params.oper?.toLowerCase() === "between" && params.qtype && params.query?.includes(";")
      ? params.query.split(";").map((part) => part.trim()).filter(Boolean)
      : [];
  const inParts =
    params.oper?.toLowerCase() === "in" && params.qtype && params.query
      ? params.query.split(/[;,]/).map((part) => part.trim()).filter(Boolean)
      : [];
  const gridParams = [...(params.grid_param ?? [])];

  if (betweenParts.length === 2 && params.qtype) {
    gridParams.unshift(
      { TB: params.qtype, OP: ">=", P: betweenParts[0] },
      { TB: params.qtype, OP: "<=", P: betweenParts[1] },
    );
  }

  if (inParts.length > 0 && params.qtype) {
    gridParams.unshift(
      ...inParts.map((part, index) => ({
        TB: params.qtype!,
        OP: "=",
        P: part,
        C: index === 0 ? "" : "OR",
        G: params.qtype!,
      })),
    );
  }

  const usingExpandedGrid = betweenParts.length === 2 || inParts.length > 0;

  const body: Record<string, any> = {
    qtype: usingExpandedGrid ? "" : (params.qtype ?? ""),
    query: usingExpandedGrid ? "" : (params.query ?? ""),
    oper: usingExpandedGrid ? "" : (params.oper ?? ""),
    page: String(params.page ?? 1),
    rp: String(params.rp ?? 50),
    sortname: params.sortname ?? "id",
    sortorder: params.sortorder ?? "desc",
  };
  if (gridParams.length) {
    body.grid_param = JSON.stringify(gridParams);
  }

  const auth = "Basic " + Buffer.from(token).toString("base64");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: auth,
      "Content-Type": "application/json",
      ixcsoft: "listar",
      "User-Agent": "node",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`IXC ${endpoint} ${res.status}: ${text.slice(0, 300)}`);
  }
  let json: IxcListResponse<T>;
  try {
    json = JSON.parse(text) as IxcListResponse<T>;
  } catch {
    throw new Error(
      `IXC ${endpoint} retornou resposta não-JSON (provável erro de autenticação ou URL). Trecho: ${text.replace(/<[^>]+>/g, " ").trim().slice(0, 200)}`,
    );
  }
  if (!Array.isArray(json.registros)) {
    return { page: "1", total: "0", registros: [] };
  }

  return json;
}

export async function ixcGetById<T = any>(endpoint: string, id: string | number): Promise<T | null> {
  const { baseUrl, token } = getConfig();
  const url = baseUrl + endpoint.replace(/^\//, "") + "/" + encodeURIComponent(String(id));
  const auth = "Basic " + Buffer.from(token).toString("base64");
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: auth, "Content-Type": "application/json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`IXC ${endpoint}/${id} ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}
