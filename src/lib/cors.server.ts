/**
 * CORS Configuration e Validation
 * Controla quais domínios podem fazer requisições
 */

export interface CorsOptions {
  allowedOrigins: string[];
  allowedMethods: string[];
  allowedHeaders: string[];
  exposedHeaders: string[];
  credentials: boolean;
  maxAge: number;
}

/**
 * Configuração padrão de CORS
 */
export function getDefaultCorsOptions(): CorsOptions {
  const isDev = process.env.NODE_ENV === "development";

  const allowedOrigins = isDev
    ? [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
        "http://localhost:9000",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8080",
        // Em desenvolvimento, aceita qualquer localhost
        "*",
      ]
    : (process.env.ALLOWED_ORIGINS?.split(",") || ["https://yourdomain.com"])
        .map((origin) => origin.trim());

  return {
    allowedOrigins,
    allowedMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-CSRF-Token",
      "X-Requested-With",
    ],
    exposedHeaders: ["Content-Type", "X-Total-Count"],
    credentials: true,
    maxAge: 3600, // 1 hora
  };
}

/**
 * Valida e retorna origin da requisição
 */
export function validateOrigin(
  requestOrigin: string | null,
  options: CorsOptions
): string | null {
  if (!requestOrigin) return null;

  // Valida se é um origin válido (URL)
  try {
    new URL(requestOrigin);
  } catch {
    return null;
  }

  // Verifica se está na lista de permitidos
  if (options.allowedOrigins.includes("*")) {
    return requestOrigin;
  }

  if (options.allowedOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }

  // Verifica com wildcard (ex: *.yourdomain.com)
  for (const allowed of options.allowedOrigins) {
    if (allowed.startsWith("*.")) {
      const domain = allowed.substring(2);
      if (requestOrigin.endsWith(domain)) {
        return requestOrigin;
      }
    }
  }

  return null;
}

/**
 * Aplica headers CORS em uma Response
 */
export function applyCorsHeaders(
  response: Response,
  requestOrigin: string | null,
  options: CorsOptions = getDefaultCorsOptions()
): Response {
  // Valida origin
  const validatedOrigin = validateOrigin(requestOrigin, options);

  if (validatedOrigin) {
    response.headers.set("Access-Control-Allow-Origin", validatedOrigin);
    response.headers.set(
      "Access-Control-Allow-Credentials",
      options.credentials ? "true" : "false"
    );
  }

  response.headers.set(
    "Access-Control-Allow-Methods",
    options.allowedMethods.join(", ")
  );
  response.headers.set(
    "Access-Control-Allow-Headers",
    options.allowedHeaders.join(", ")
  );
  response.headers.set(
    "Access-Control-Expose-Headers",
    options.exposedHeaders.join(", ")
  );
  response.headers.set(
    "Access-Control-Max-Age",
    options.maxAge.toString()
  );

  return response;
}

/**
 * Handler para requisições OPTIONS (preflight)
 */
export function handleCorsPreFlight(
  request: Request,
  options: CorsOptions = getDefaultCorsOptions()
): Response | null {
  if (request.method !== "OPTIONS") return null;

  const requestOrigin = request.headers.get("origin");
  const response = new Response(null, { status: 204 });

  return applyCorsHeaders(response, requestOrigin, options);
}

/**
 * Middleware para validar CORS em requisições
 */
export function corsMiddleware(
  request: Request,
  options: CorsOptions = getDefaultCorsOptions()
): {
  isValid: boolean;
  error?: string;
} {
  const isDev = process.env.NODE_ENV === "development";
  const requestOrigin = request.headers.get("origin");

  // Requisições sem origin são permitidas (server-to-server)
  if (!requestOrigin) {
    return { isValid: true };
  }

  // Em desenvolvimento, aceita qualquer origin (facilita testes)
  if (isDev) {
    return { isValid: true };
  }

  // Em produção, valida rigorosamente
  const validatedOrigin = validateOrigin(requestOrigin, options);

  if (!validatedOrigin) {
    return {
      isValid: false,
      error: `Origin ${requestOrigin} não é permitido`,
    };
  }

  return { isValid: true };
}

/**
 * Log de tentativas CORS inválidas
 */
export function logCorsViolation(
  requestOrigin: string | null,
  url: string,
  method: string
) {
  console.warn(
    `[CORS VIOLATION] Origin: ${requestOrigin || "none"}, Method: ${method}, URL: ${url}`
  );
  // Enviar para serviço de logging (Sentry, DataDog, etc)
}

/**
 * Exemplo de uso em src/server.ts:
 *
 * import { handleCorsPreFlight, applyCorsHeaders, corsMiddleware } from "@/lib/cors.server";
 *
 * export default {
 *   async fetch(request: Request, env: unknown, ctx: unknown) {
 *     // Handle preflight
 *     const preflightResponse = handleCorsPreFlight(request);
 *     if (preflightResponse) return preflightResponse;
 *
 *     // Validar CORS
 *     const cors = corsMiddleware(request);
 *     if (!cors.isValid) {
 *       logCorsViolation(request.headers.get("origin"), request.url, request.method);
 *       return new Response(
 *         JSON.stringify({ error: cors.error }),
 *         { status: 403 }
 *       );
 *     }
 *
 *     // Processar requisição...
 *     let response = await handler.fetch(request, env, ctx);
 *
 *     // Aplicar CORS headers
 *     response = applyCorsHeaders(response, request.headers.get("origin"));
 *
 *     return response;
 *   }
 * };
 */
