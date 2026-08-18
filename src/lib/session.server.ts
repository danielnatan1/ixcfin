// Server-only. Sessão assinada (HMAC-SHA256) enviada como Bearer token —
// substitui o cookie de sessão. O token fica no localStorage do navegador
// e é anexado em toda chamada de serverFn (ver src/lib/auth-token.ts).
//
// Trocado a partir da abordagem anterior (cookie httpOnly via
// @tanstack/react-start's useSession) porque a validação de login estava
// falhando: o problema real não era a sessão, e sim que o IXC só aceita
// Basic Auth com o TOKEN MESTRE — não com login/senha de um usuário comum
// (ver ixc-auth.server.ts).

import { createHmac, timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";

export interface IxcSessionData {
  login: string;
  nome: string;
  email?: string;
  exp: number; // unix seconds
}

const TTL_SECONDS = 60 * 60 * 12; // 12 horas

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error(
      "SESSION_SECRET não configurado no servidor (ou tem menos de 32 caracteres). " +
        "Defina uma string aleatória e longa na variável de ambiente SESSION_SECRET.",
    );
  }
  return s;
}

function b64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function b64urlDecode(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

function sign(payload: string): string {
  return b64url(createHmac("sha256", secret()).update(payload).digest());
}

export function signSession(data: Omit<IxcSessionData, "exp">, ttlSeconds = TTL_SECONDS): string {
  const payload: IxcSessionData = { ...data, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const body = b64url(JSON.stringify(payload));
  const sig = sign(body);
  return `${body}.${sig}`;
}

export function verifySession(token: string | undefined | null): IxcSessionData | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(b64urlDecode(body).toString("utf8")) as IxcSessionData;
    if (!data.exp || data.exp * 1000 < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function readBearer(): string | null {
  const h = getRequestHeader("authorization") || getRequestHeader("Authorization");
  if (!h) return null;
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : null;
}

export function getSessionOrNull(): IxcSessionData | null {
  return verifySession(readBearer());
}

export function requireSession(): IxcSessionData {
  const s = getSessionOrNull();
  if (!s) throw new Error("Não autenticado.");
  return s;
}
