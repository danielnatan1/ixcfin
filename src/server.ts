import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { applySecurityHeaders } from "./lib/security-headers";
import { applyCorsHeaders, handleCorsPreFlight, corsMiddleware, logCorsViolation } from "./lib/cors.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/**
 * Extrai IP do cliente (funciona atrás de proxy)
 */
function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // 1. Verificar CORS preflight
      const preflightResponse = handleCorsPreFlight(request);
      if (preflightResponse) {
        return applySecurityHeaders(preflightResponse);
      }

      // 2. Validar CORS (apenas em produção)
      const corsCheck = corsMiddleware(request);
      if (!corsCheck.isValid) {
        const isDev = process.env.NODE_ENV === "development";
        if (!isDev) {
          logCorsViolation(request.headers.get("origin"), request.url, request.method);
          const response = new Response(
            JSON.stringify({ error: corsCheck.error }),
            { status: 403 }
          );
          return applySecurityHeaders(response);
        }
      }

      // 3. Processar requisição
      const handler = await getServerEntry();
      let response = await handler.fetch(request, env, ctx);
      response = await normalizeCatastrophicSsrResponse(response);

      // 4. Aplicar security headers
      response = applySecurityHeaders(response);

      // 5. Aplicar CORS headers
      response = applyCorsHeaders(response, request.headers.get("origin"));

      // 6. Remover headers sensíveis
      response.headers.delete("X-Powered-By");
      response.headers.delete("Server");

      return response;
    } catch (error) {
      console.error(error);
      const response = new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      return applySecurityHeaders(response);
    }
  },
};
