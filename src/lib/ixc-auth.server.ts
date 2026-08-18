// Server-only. Valida login e senha do usuário buscando o cadastro dele no
// IXC (via token mestre, já configurado em IXC_TOKEN) e comparando a senha
// informada com o valor salvo em usuarios.senha.
//
// IMPORTANTE: o webservice do IXC só aceita Basic Auth com o TOKEN MESTRE
// (o "id:hash" configurado em IXC_TOKEN) — ele NÃO autentica com o e-mail e
// senha de um usuário comum. Por isso a verificação é feita assim: busca-se
// o registro do usuário com o token mestre e compara-se a senha enviada com
// o campo "senha" salvo, que pode estar em texto puro ou em hash
// (md5/sha1/sha256/sha512), dependendo da versão/config do IXC.

import { createHash } from "node:crypto";

export interface IxcAuthResult {
  ok: boolean;
  message?: string;
  login?: string;
  nome?: string;
  email?: string;
}

export async function verifyIxcCredentials(login: string, senha: string): Promise<IxcAuthResult> {
  const trimmedLogin = login.trim();
  if (!trimmedLogin || !senha) {
    return { ok: false, message: "Informe usuário e senha." };
  }

  const { ixcList } = await import("./ixc.server");

  let registros: Array<Record<string, unknown>>;
  try {
    ({ registros } = await ixcList("usuarios", {
      qtype: "usuarios.email",
      query: trimmedLogin,
      oper: "=",
      rp: 1,
      page: 1,
    }));
  } catch {
    return { ok: false, message: "Não foi possível conectar ao IXC. Tente novamente." };
  }

  const user = registros[0];
  if (!user) return { ok: false, message: "Usuário ou senha inválidos." };

  const stored = String(user.senha ?? "").trim();
  const hash = (algo: string) => createHash(algo).update(senha).digest("hex").toLowerCase();
  const candidates = new Set([senha, hash("md5"), hash("sha1"), hash("sha256"), hash("sha512")]);
  if (!stored || !candidates.has(stored.toLowerCase())) {
    return { ok: false, message: "Usuário ou senha inválidos." };
  }

  const status = String(user.status ?? "A").toUpperCase();
  if (status === "I") {
    return { ok: false, message: "Usuário inativo." };
  }

  return {
    ok: true,
    login: trimmedLogin,
    nome: String(user.nome ?? trimmedLogin),
    email: String(user.email ?? trimmedLogin),
  };
}
