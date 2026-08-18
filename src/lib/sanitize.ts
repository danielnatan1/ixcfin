/**
 * Sanitização de output para proteção contra XSS
 * Use para escapar dados do usuário antes de renderizar no HTML
 */

/**
 * Escapa caracteres especiais HTML
 * Mais simples e direto que DOMPurify
 * Use quando for apenas texto (não HTML formatado)
 */
export function escapeHtml(text: string | null | undefined): string {
  if (!text) return "";

  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
    "/": "&#x2F;",
  };

  return String(text).replace(/[&<>"'\/]/g, (char) => map[char] || char);
}

/**
 * Sanitiza URLs para prevenir javascript: protocols
 */
export function sanitizeUrl(url: string | null | undefined): string {
  if (!url) return "#";

  const trimmed = String(url).trim();

  // Bloqueia javascript: e data: protocols
  if (trimmed.toLowerCase().startsWith("javascript:")) return "#";
  if (trimmed.toLowerCase().startsWith("data:")) return "#";
  if (trimmed.toLowerCase().startsWith("vbscript:")) return "#";

  // Permite http, https, mailto, tel, etc
  try {
    new URL(trimmed);
    return trimmed;
  } catch {
    // Retorna # se não for URL válida
    return "#";
  }
}

/**
 * Sanitiza atributos HTML
 * Remove atributos perigosos como onclick, onerror, etc
 */
export function sanitizeAttribute(
  name: string,
  value: string | null | undefined
): boolean {
  if (!value) return false;

  // Lista de atributos perigosos
  const dangerousAttributes = [
    "onclick",
    "onerror",
    "onload",
    "onmouseover",
    "onmouseout",
    "onkeydown",
    "onkeyup",
    "onfocus",
    "onblur",
    "onchange",
    "onsubmit",
    "ondrag",
    "ondrop",
    "onwheel",
    "onscroll",
    "onwheel",
  ];

  return !dangerousAttributes.includes(name.toLowerCase());
}

/**
 * Limpa dados de entrada (input sanitization)
 * Remove caracteres perigosos
 */
export function sanitizeInput(input: string | null | undefined): string {
  if (!input) return "";

  // Remove null bytes
  let cleaned = String(input).replace(/\0/g, "");

  // Remove caracteres de controle perigosos
  cleaned = cleaned.replace(/[\x00-\x1f\x7f-\x9f]/g, "");

  // Limita tamanho
  if (cleaned.length > 10000) {
    cleaned = cleaned.substring(0, 10000);
  }

  return cleaned;
}

/**
 * Valida e sanitiza emails
 */
export function sanitizeEmail(email: string | null | undefined): string {
  if (!email) return "";

  const cleaned = sanitizeInput(email).toLowerCase().trim();

  // Regex simples para email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (emailRegex.test(cleaned)) {
    return cleaned;
  }

  return "";
}

/**
 * Valida e sanitiza nomes de usuário
 */
export function sanitizeUsername(username: string | null | undefined): string {
  if (!username) return "";

  let cleaned = sanitizeInput(username).trim();

  // Apenas alfanuméricos, _, e -
  cleaned = cleaned.replace(/[^a-zA-Z0-9._-]/g, "");

  // Limita tamanho
  if (cleaned.length > 50) {
    cleaned = cleaned.substring(0, 50);
  }

  return cleaned;
}

/**
 * Formata números para evitar injeção
 */
export function sanitizeNumber(value: unknown): number {
  const num = Number(value);
  return isNaN(num) ? 0 : Math.floor(num);
}

/**
 * Hook React para usar em componentes
 * Retorna função segura para exibir dados do usuário
 */
export function useSanitize() {
  return {
    html: escapeHtml,
    url: sanitizeUrl,
    email: sanitizeEmail,
    username: sanitizeUsername,
    number: sanitizeNumber,
    input: sanitizeInput,
  };
}

/**
 * Exemplo de uso em componentes:
 *
 * import { escapeHtml } from "@/lib/sanitize";
 *
 * function UserProfile({ user }) {
 *   return (
 *     <div>
 *       <h1>{escapeHtml(user.nome)}</h1>
 *       <a href={sanitizeUrl(user.website)}>Website</a>
 *     </div>
 *   );
 * }
 */
