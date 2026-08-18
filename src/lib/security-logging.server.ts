/**
 * Security Event Logging
 * Registra eventos de segurança para auditoria e detecção de anomalias
 */

export type SecurityEventType =
  | "LOGIN_ATTEMPT"
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "PERMISSION_DENIED"
  | "RATE_LIMIT_EXCEEDED"
  | "CSRF_VIOLATION"
  | "CORS_VIOLATION"
  | "XSS_ATTEMPT"
  | "SQL_INJECTION_ATTEMPT"
  | "UNAUTHORIZED_ACCESS"
  | "PRIVILEGE_ESCALATION"
  | "DATA_EXPORT"
  | "DATA_MODIFICATION"
  | "DELETE_OPERATION";

export type SecuritySeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface SecurityEvent {
  type: SecurityEventType;
  severity: SecuritySeverity;
  userId?: string;
  userEmail?: string;
  ip: string;
  userAgent?: string;
  timestamp: Date;
  url: string;
  method: string;
  details?: Record<string, unknown>;
  result: "SUCCESS" | "FAILURE";
}

/**
 * Mapeia tipo de evento para severidade padrão
 */
function getDefaultSeverity(type: SecurityEventType): SecuritySeverity {
  const severityMap: Record<SecurityEventType, SecuritySeverity> = {
    LOGIN_ATTEMPT: "LOW",
    LOGIN_SUCCESS: "LOW",
    LOGIN_FAILED: "MEDIUM",
    LOGOUT: "LOW",
    PERMISSION_DENIED: "MEDIUM",
    RATE_LIMIT_EXCEEDED: "MEDIUM",
    CSRF_VIOLATION: "HIGH",
    CORS_VIOLATION: "HIGH",
    XSS_ATTEMPT: "CRITICAL",
    SQL_INJECTION_ATTEMPT: "CRITICAL",
    UNAUTHORIZED_ACCESS: "HIGH",
    PRIVILEGE_ESCALATION: "CRITICAL",
    DATA_EXPORT: "MEDIUM",
    DATA_MODIFICATION: "HIGH",
    DELETE_OPERATION: "HIGH",
  };

  return severityMap[type];
}

/**
 * Log de evento de segurança no console
 */
function logToConsole(event: SecurityEvent) {
  const colorCode = {
    LOW: "\x1b[36m", // Cyan
    MEDIUM: "\x1b[33m", // Yellow
    HIGH: "\x1b[31m", // Red
    CRITICAL: "\x1b[35m", // Magenta
  };

  const reset = "\x1b[0m";
  const color = colorCode[event.severity];

  console.log(
    `${color}[SECURITY ${event.severity}]${reset} ${event.type} | User: ${event.userId || "anonymous"} | IP: ${event.ip} | ${event.url}`
  );

  if (event.details) {
    console.log(`  Details:`, event.details);
  }
}

/**
 * Log de evento em arquivo
 */
async function logToFile(event: SecurityEvent) {
  if (typeof window !== "undefined") return; // Apenas server-side

  try {
    const fs = await import("fs/promises");
    const logFile = `./logs/security-${new Date().toISOString().split("T")[0]}.log`;

    const logEntry = JSON.stringify({
      ...event,
      timestamp: event.timestamp.toISOString(),
    });

    await fs.appendFile(logFile, logEntry + "\n");
  } catch (error) {
    console.error("Erro ao escrever log de segurança:", error);
  }
}

/**
 * Enviar evento para serviço externo (Sentry, DataDog, etc)
 */
async function sendToExternalService(event: SecurityEvent) {
  const externalLogUrl = process.env.SECURITY_LOG_URL;
  if (!externalLogUrl) return;

  try {
    await fetch(externalLogUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SECURITY_LOG_TOKEN}`,
      },
      body: JSON.stringify({
        ...event,
        timestamp: event.timestamp.toISOString(),
      }),
    });
  } catch (error) {
    console.error("Erro ao enviar log para serviço externo:", error);
  }
}

/**
 * Armazena evento em banco de dados
 */
async function logToDatabase(event: SecurityEvent, db?: any) {
  if (!db) return;

  try {
    await db.query(
      `INSERT INTO security_events 
       (type, severity, user_id, user_email, ip, user_agent, timestamp, url, method, result, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.type,
        event.severity,
        event.userId || null,
        event.userEmail || null,
        event.ip,
        event.userAgent || null,
        event.timestamp,
        event.url,
        event.method,
        event.result,
        event.details ? JSON.stringify(event.details) : null,
      ]
    );
  } catch (error) {
    console.error("Erro ao registrar evento no banco:", error);
  }
}

/**
 * Log principal de evento de segurança
 */
export async function logSecurityEvent(
  type: SecurityEventType,
  options: {
    userId?: string;
    userEmail?: string;
    ip: string;
    userAgent?: string;
    url: string;
    method: string;
    details?: Record<string, unknown>;
    result?: "SUCCESS" | "FAILURE";
    severity?: SecuritySeverity;
    db?: any;
  }
) {
  const event: SecurityEvent = {
    type,
    severity: options.severity || getDefaultSeverity(type),
    userId: options.userId,
    userEmail: options.userEmail,
    ip: options.ip,
    userAgent: options.userAgent,
    timestamp: new Date(),
    url: options.url,
    method: options.method,
    details: options.details,
    result: options.result || "SUCCESS",
  };

  // Log no console
  logToConsole(event);

  // Log em arquivo
  if (process.env.NODE_ENV === "production") {
    await logToFile(event);
  }

  // Log em banco de dados
  if (options.db) {
    await logToDatabase(event, options.db);
  }

  // Log em serviço externo
  if (process.env.SECURITY_LOG_URL) {
    await sendToExternalService(event);
  }

  // Alertas para eventos críticos
  if (event.severity === "CRITICAL") {
    await alertCriticalEvent(event);
  }
}

/**
 * Alerta para eventos críticos
 * Pode enviar email, SMS, Slack, etc
 */
async function alertCriticalEvent(event: SecurityEvent) {
  const slackWebhook = process.env.SLACK_WEBHOOK_URL;
  if (!slackWebhook) return;

  try {
    await fetch(slackWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `🚨 CRITICAL SECURITY EVENT: ${event.type}`,
        blocks: [
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `🚨 *${event.type}* - CRITICAL\n\nUser: ${event.userId || "Unknown"}\nIP: ${event.ip}\nURL: ${event.url}`,
            },
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*Timestamp:*\n${event.timestamp.toISOString()}`,
              },
              {
                type: "mrkdwn",
                text: `*Method:*\n${event.method}`,
              },
            ],
          },
        ],
      }),
    });
  } catch (error) {
    console.error("Erro ao enviar alerta para Slack:", error);
  }
}

/**
 * Helpers para logs comuns
 */
export const SecurityLogs = {
  loginAttempt: (ip: string, userId: string, url: string) =>
    logSecurityEvent("LOGIN_ATTEMPT", {
      ip,
      userId,
      url,
      method: "POST",
    }),

  loginSuccess: (ip: string, userId: string, url: string) =>
    logSecurityEvent("LOGIN_SUCCESS", {
      ip,
      userId,
      url,
      method: "POST",
      result: "SUCCESS",
    }),

  loginFailed: (ip: string, userId: string, url: string, reason: string) =>
    logSecurityEvent("LOGIN_FAILED", {
      ip,
      userId,
      url,
      method: "POST",
      result: "FAILURE",
      details: { reason },
    }),

  logout: (ip: string, userId: string, url: string) =>
    logSecurityEvent("LOGOUT", {
      ip,
      userId,
      url,
      method: "POST",
    }),

  permissionDenied: (
    ip: string,
    userId: string,
    url: string,
    resource: string
  ) =>
    logSecurityEvent("PERMISSION_DENIED", {
      ip,
      userId,
      url,
      method: "GET",
      result: "FAILURE",
      details: { resource },
    }),

  rateLimitExceeded: (ip: string, url: string) =>
    logSecurityEvent("RATE_LIMIT_EXCEEDED", {
      ip,
      url,
      method: "POST",
      result: "FAILURE",
    }),

  csrfViolation: (ip: string, url: string) =>
    logSecurityEvent("CSRF_VIOLATION", {
      ip,
      url,
      method: "POST",
      result: "FAILURE",
      severity: "HIGH",
    }),

  xssAttempt: (ip: string, userId: string, url: string, payload: string) =>
    logSecurityEvent("XSS_ATTEMPT", {
      ip,
      userId,
      url,
      method: "POST",
      result: "FAILURE",
      severity: "CRITICAL",
      details: { payload: payload.substring(0, 100) },
    }),

  dataModification: (
    ip: string,
    userId: string,
    url: string,
    resourceId: string
  ) =>
    logSecurityEvent("DATA_MODIFICATION", {
      ip,
      userId,
      url,
      method: "PUT",
      result: "SUCCESS",
      details: { resourceId },
    }),
};

/**
 * Exemplo de uso:
 *
 * import { logSecurityEvent, SecurityLogs } from "@/lib/security-logging.server";
 *
 * // Login attempt
 * await SecurityLogs.loginAttempt(clientIp, username, request.url);
 *
 * // ou customizado
 * await logSecurityEvent("UNAUTHORIZED_ACCESS", {
 *   ip: clientIp,
 *   userId: user.id,
 *   url: request.url,
 *   method: request.method,
 *   result: "FAILURE",
 *   details: { reason: "Invalid permissions" }
 * });
 */
