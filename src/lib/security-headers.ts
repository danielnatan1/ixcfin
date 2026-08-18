/**
 * Security Headers para proteção contra XSS, Clickjacking, MIME-sniffing, etc.
 * Implementa OWASP Top 10 security practices
 */

export function getSecurityHeaders(): Record<string, string> {
  const isDev = process.env.NODE_ENV === "development";

  return {
    // Força HTTPS por 1 ano (incluir subdomínios)
    // Remove em desenvolvimento (localhost não tem HTTPS)
    ...(isDev ? {} : {
      "Strict-Transport-Security":
        "max-age=31536000; includeSubDomains; preload",
    }),

    // Content Security Policy - Previne XSS e Clickjacking
    "Content-Security-Policy": [
      "default-src 'self'",
      // Scripts: self + unsafe-inline/eval (TanStack Start precisa)
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      // Styles: self + unsafe-inline (Tailwind precisa)
      "style-src 'self' 'unsafe-inline' 'nonce-random'",
      // Images: self + data + https
      "img-src 'self' data: https:",
      // Fonts: self + data (Google Fonts)
      "font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com",
      // Conexões: self + API IXC
      `connect-src 'self' ${process.env.VITE_IXC_API_URL || "https://api.ixc.com.br"}`,
      // Frames: not allowed (previne clickjacking)
      "frame-ancestors 'none'",
      // Base URI: apenas self
      "base-uri 'self'",
      // Form action: apenas self
      "form-action 'self'",
      // Object: none (Flash/plugins)
      "object-src 'none'",
    ].join("; "),

    // Impede browser de fazer MIME-type sniffing
    "X-Content-Type-Options": "nosniff",

    // Impede clickjacking
    "X-Frame-Options": "DENY",

    // XSS Protection para navegadores antigos
    "X-XSS-Protection": "1; mode=block",

    // Controla informações de referer
    "Referrer-Policy": "strict-origin-when-cross-origin",

    // Desativa features perigosas do navegador
    "Permissions-Policy": [
      "geolocation=()",
      "microphone=()",
      "camera=()",
      "payment=()",
      "usb=()",
      "magnetometer=()",
      "gyroscope=()",
      "accelerometer=()",
      "vr=()",
      "xr-spatial-tracking=()",
    ].join(", "),

    // Remove informações do servidor
    "Server": "nginx", // Mascarar info real

    // Previne MIME sniffing para PDFs
    "X-Content-Type-Options": "nosniff",

    // Adiciona proteção contra drive-by downloads
    "X-Download-Options": "noopen",

    // Previne abertura de PDF no navegador
    "X-Content-Security-Policy": "nosniff",
  };
}

/**
 * Aplica headers de segurança em uma Response
 */
export function applySecurityHeaders(response: Response): Response {
  const headers = getSecurityHeaders();

  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  // Remove headers sensíveis
  response.headers.delete("X-Powered-By");
  response.headers.delete("Server");

  return response;
}
