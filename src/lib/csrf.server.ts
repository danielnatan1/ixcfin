/**
 * CSRF (Cross-Site Request Forgery) Protection
 * Implementa tokens CSRF para proteger formulários POST/PUT/DELETE
 */

import { randomBytes, createHash } from "crypto";

/**
 * Gera um token CSRF aleatório e único
 */
export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Cria um hash do token (para armazenar de forma segura)
 */
export function hashCsrfToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Valida um token CSRF
 * Compara o token do request com o da sessão
 */
export function validateCsrfToken(
  tokenFromRequest: string | null | undefined,
  tokenFromSession: string | null | undefined
): boolean {
  if (!tokenFromRequest || !tokenFromSession) {
    return false;
  }

  // Usar hash para comparação (timing-safe comparison)
  const requestHash = hashCsrfToken(tokenFromRequest);
  const sessionHash = hashCsrfToken(tokenFromSession);

  // Comparação segura contra timing attacks
  return timingSafeEqual(requestHash, sessionHash);
}

/**
 * Comparação segura contra timing attacks
 * Leva sempre o mesmo tempo independente de qual caractere difere
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Middleware para validar CSRF em requisições POST/PUT/DELETE
 */
export function validateCsrfMiddleware(request: Request) {
  // GET requests não precisam de CSRF token
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return { isValid: true };
  }

  const contentType = request.headers.get("content-type") || "";

  // Apenas validar para requisições JSON ou form-encoded
  if (
    !contentType.includes("application/json") &&
    !contentType.includes("application/x-www-form-urlencoded") &&
    !contentType.includes("multipart/form-data")
  ) {
    return { isValid: true };
  }

  // Extrair token do header (X-CSRF-Token é padrão)
  const csrfTokenFromHeader = request.headers.get("x-csrf-token");

  if (!csrfTokenFromHeader) {
    return {
      isValid: false,
      error: "CSRF token é necessário para esta operação",
    };
  }

  // Token será validado no handler usando a sessão do usuário
  return { isValid: true, token: csrfTokenFromHeader };
}

/**
 * Logger de violações CSRF
 */
export function logCsrfViolation(
  ip: string | null,
  method: string,
  url: string,
  reason: string
) {
  console.warn(
    `[CSRF VIOLATION] IP: ${ip || "unknown"}, Method: ${method}, URL: ${url}, Reason: ${reason}`
  );
  // Enviar para serviço de logging
}

/**
 * Exemplo de uso em componentes React:
 *
 * import { useCsrfToken } from "@/lib/csrf-client";
 *
 * function LoginForm() {
 *   const csrfToken = useCsrfToken();
 *
 *   const handleSubmit = async (e) => {
 *     e.preventDefault();
 *
 *     const response = await fetch("/login", {
 *       method: "POST",
 *       headers: {
 *         "Content-Type": "application/json",
 *         "X-CSRF-Token": csrfToken, // ✅ Enviar token
 *       },
 *       body: JSON.stringify({ username, password }),
 *     });
 *   };
 *
 *   return <form onSubmit={handleSubmit}>...</form>;
 * }
 */

/**
 * Exemplo de uso em server-side:
 *
 * import { validateCsrfMiddleware, validateCsrfToken } from "@/lib/csrf.server";
 *
 * export const loginFn = createServerFn({ method: "POST" })
 *   .handler(async ({ request }) => {
 *     // Validar presença do token
 *     const csrf = validateCsrfMiddleware(request);
 *     if (!csrf.isValid) {
 *       throw new Error(csrf.error);
 *     }
 *
 *     // Recuperar token armazenado na sessão
 *     const sessionToken = await getSessionToken(request);
 *
 *     // Validar token
 *     if (!validateCsrfToken(csrf.token, sessionToken)) {
 *       logCsrfViolation(getClientIp(request), request.method, request.url, "Token mismatch");
 *       throw new Error("CSRF token inválido");
 *     }
 *
 *     // Processar requisição...
 *   });
 */
