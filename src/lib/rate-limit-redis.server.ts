/**
 * Rate Limiting com Redis
 * Versão distribuída que funciona em serverless e cluster
 *
 * Setup Redis:
 * - Local: redis-server
 * - Docker: docker run -d -p 6379:6379 redis:latest
 * - Cloud: Upstash, Redis Cloud, etc
 */

/**
 * Configuração de rate limit
 */
export interface RateLimitConfig {
  maxAttempts: number; // Máximo de tentativas
  windowMs: number; // Janela de tempo em ms
  keyPrefix: string; // Prefixo da chave Redis
}

/**
 * Resultado de verificação de rate limit
 */
export interface RateLimitResult {
  blocked: boolean;
  attempts: number;
  remainingAttempts: number;
  resetAfterSeconds?: number;
  retryAfterSeconds?: number;
}

/**
 * Classe para gerenciar rate limiting
 */
export class RateLimiter {
  private redisUrl: string;

  constructor(redisUrl?: string) {
    this.redisUrl = redisUrl || process.env.REDIS_URL || "redis://localhost:6379";
  }

  /**
   * Verifica se está dentro do rate limit
   */
  async check(key: string, config: RateLimitConfig): Promise<RateLimitResult> {
    const redisKey = `${config.keyPrefix}:${key}`;
    const now = Date.now();
    const windowStart = now - config.windowMs;

    try {
      // Conexão Redis (usando Fetch API - compatível com edge)
      const response = await fetch(`${this.redisUrl}/api`, {
        method: "POST",
        body: JSON.stringify({
          commands: [
            // Remove entradas antigas
            ["ZREMRANGEBYSCORE", redisKey, "-inf", windowStart],
            // Conta tentativas na janela
            ["ZCARD", redisKey],
            // Adiciona nova tentativa
            ["ZADD", redisKey, now, `${now}-${Math.random()}`],
            // Define expiração
            ["EXPIRE", redisKey, Math.ceil(config.windowMs / 1000)],
            // Retorna info
            ["ZCARD", redisKey],
            ["ZRANGE", redisKey, "0", "0"],
          ],
        }),
      });

      const data = await response.json() as any[];
      const attemptsBefore = data[1] as number;
      const attemptsAfter = data[4] as number;

      const blocked = attemptsBefore >= config.maxAttempts;
      const ttl = await this.getTTL(redisKey);

      return {
        blocked,
        attempts: attemptsAfter,
        remainingAttempts: Math.max(0, config.maxAttempts - attemptsAfter),
        resetAfterSeconds: ttl,
        retryAfterSeconds: blocked ? ttl : undefined,
      };
    } catch (error) {
      // Fallback para memory-based em caso de erro Redis
      console.error("Rate limit Redis error, falling back to memory:", error);
      return this.checkMemory(key, config);
    }
  }

  /**
   * Reset manual de rate limit
   */
  async reset(key: string, config: RateLimitConfig): Promise<void> {
    const redisKey = `${config.keyPrefix}:${key}`;

    try {
      await fetch(`${this.redisUrl}/api`, {
        method: "POST",
        body: JSON.stringify({
          commands: [["DEL", redisKey]],
        }),
      });
    } catch (error) {
      console.error("Error resetting rate limit:", error);
    }
  }

  /**
   * Get TTL
   */
  private async getTTL(key: string): Promise<number> {
    try {
      const response = await fetch(`${this.redisUrl}/api`, {
        method: "POST",
        body: JSON.stringify({
          commands: [["TTL", key]],
        }),
      });

      const data = await response.json() as any[];
      return Math.max(1, data[0]);
    } catch {
      return 60;
    }
  }

  /**
   * Fallback: Memory-based rate limiting
   * Usar apenas em desenvolvimento ou monolito single-server
   */
  private memoryStore = new Map<string, number[]>();

  private checkMemory(
    key: string,
    config: RateLimitConfig
  ): RateLimitResult {
    const now = Date.now();
    const windowStart = now - config.windowMs;

    // Inicializar ou recuperar
    let attempts = this.memoryStore.get(key) || [];

    // Filtrar tentativas dentro da janela
    attempts = attempts.filter((t) => t > windowStart);

    const blocked = attempts.length >= config.maxAttempts;

    // Adicionar nova tentativa
    attempts.push(now);
    this.memoryStore.set(key, attempts);

    // Limpar dados antigos periodicamente
    if (Math.random() < 0.01) {
      this.cleanupMemoryStore();
    }

    const oldestAttempt = attempts[0];
    const resetAfterSeconds = Math.ceil((oldestAttempt + config.windowMs - now) / 1000);

    return {
      blocked,
      attempts: attempts.length,
      remainingAttempts: Math.max(0, config.maxAttempts - attempts.length),
      resetAfterSeconds,
      retryAfterSeconds: blocked ? resetAfterSeconds : undefined,
    };
  }

  private cleanupMemoryStore() {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 horas

    for (const [key, attempts] of this.memoryStore.entries()) {
      const recentAttempts = attempts.filter((t) => now - t < maxAge);
      if (recentAttempts.length === 0) {
        this.memoryStore.delete(key);
      } else {
        this.memoryStore.set(key, recentAttempts);
      }
    }
  }
}

/**
 * Instância global de rate limiter
 */
let rateLimiter: RateLimiter;

export function getRateLimiter(): RateLimiter {
  if (!rateLimiter) {
    rateLimiter = new RateLimiter();
  }
  return rateLimiter;
}

/**
 * Middleware de rate limiting para serverFn
 */
export async function rateLimitMiddleware(
  key: string,
  config: Partial<RateLimitConfig> = {}
) {
  const defaultConfig: RateLimitConfig = {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutos
    keyPrefix: "rate-limit",
    ...config,
  };

  const limiter = getRateLimiter();
  const result = await limiter.check(key, defaultConfig);

  if (result.blocked) {
    const error = new Error(
      `Too many attempts. Try again in ${result.retryAfterSeconds} seconds.`
    );
    (error as any).statusCode = 429;
    (error as any).retryAfter = result.retryAfterSeconds;
    throw error;
  }

  return result;
}

/**
 * Exemplo de uso em auth.functions.ts:
 *
 * import { rateLimitMiddleware } from "@/lib/rate-limit-redis.server";
 *
 * export const loginFn = createServerFn({ method: "POST" })
 *   .inputValidator((d) => LoginSchema.parse(d))
 *   .handler(async ({ data }) => {
 *     const key = data.login.trim().toLowerCase();
 *
 *     // Rate limit check
 *     await rateLimitMiddleware(key, {
 *       maxAttempts: 5,
 *       windowMs: 15 * 60 * 1000, // 15 min
 *       keyPrefix: "login",
 *     });
 *
 *     // Processar login...
 *     const result = await verifyIxcCredentials(data.login, data.senha);
 *
 *     if (!result.ok) {
 *       throw new Error(result.message);
 *     }
 *
 *     // Limpar rate limit após sucesso
 *     const limiter = getRateLimiter();
 *     await limiter.reset(key, {
 *       maxAttempts: 5,
 *       windowMs: 15 * 60 * 1000,
 *       keyPrefix: "login",
 *     });
 *
 *     return { token, login, nome };
 *   });
 */

/**
 * Configuração do .env:
 *
 * # Redis
 * REDIS_URL=redis://localhost:6379
 * # ou para Upstash
 * REDIS_URL=redis://default:seu_password@seu_host.upstash.io:38501
 */
