// Client-side: guarda o token de sessão (assinado no servidor) no
// localStorage e o anexa como Bearer token em toda chamada de serverFn.
// Substitui a abordagem de cookie httpOnly, que não estava validando o
// login corretamente neste ambiente.

import { createMiddleware } from "@tanstack/react-start";

const KEY = "navix_token";

export interface AuthTokenPayload {
  login: string;
  nome: string;
  email?: string;
  exp: number;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(KEY, token);
    else window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

// Decodifica o token no cliente só para leitura rápida (nome, e-mail,
// expiração) — a validação de verdade (assinatura) acontece no servidor.
export function decodeAuthToken(token: string | null): AuthTokenPayload | null {
  if (!token) return null;
  const [body] = token.split(".");
  if (!body) return null;
  try {
    const pad = body.length % 4 === 0 ? "" : "=".repeat(4 - (body.length % 4));
    const json = atob(body.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const data = JSON.parse(json) as AuthTokenPayload;
    if (!data.exp || data.exp * 1000 < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export const attachAuthToken = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const token = getAuthToken();
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
