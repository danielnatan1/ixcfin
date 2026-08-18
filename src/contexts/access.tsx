/**
 * Access Context com Session Timeout
 * Gerencia autenticação, timeout de sessão e logout automático
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import { decodeAuthToken, getAuthToken, setAuthToken } from "@/lib/auth-token";
import type { AuthTokenPayload } from "@/lib/auth-token";

interface AccessContextType {
  user: AuthTokenPayload;
  isLoading: boolean;
  logout: () => Promise<void>;
  sessionWarning: boolean;
  timeUntilExpire: number | null;
}

const Ctx = createContext<AccessContextType | null>(null);

export function AccessProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthTokenPayload | null>(null);
  const [sessionWarning, setSessionWarning] = useState(false);
  const [timeUntilExpire, setTimeUntilExpire] = useState<number | null>(null);

  // Validar token ao montar
  useEffect(() => {
    const token = getAuthToken();
    const decoded = token ? decodeAuthToken(token) : null;

    if (!decoded) {
      setAuthToken(null);
      setUser(null);
      navigate({ to: "/auth", replace: true });
    } else {
      setUser(decoded);
    }

    setIsLoading(false);
  }, [navigate]);

  // Verificar expiração do token periodicamente
  useEffect(() => {
    if (!user) return;

    const checkExpiration = () => {
      const token = getAuthToken();
      const decoded = token ? decodeAuthToken(token) : null;

      if (!decoded) {
        // Token expirado
        handleLogout();
        return;
      }

      const now = Math.floor(Date.now() / 1000);
      const timeUntilExp = decoded.exp - now;
      const warningThreshold = 5 * 60; // 5 minutos

      setTimeUntilExpire(timeUntilExp);

      // Mostrar warning se está perto de expirar
      if (timeUntilExp < warningThreshold && timeUntilExp > 0) {
        setSessionWarning(true);
      } else if (timeUntilExp <= 0) {
        // Tempo acabou
        handleLogout();
      }
    };

    // Verificar a cada 1 minuto
    checkExpiration();
    const interval = setInterval(checkExpiration, 60 * 1000);

    return () => clearInterval(interval);
  }, [user, navigate]);

  const handleLogout = useCallback(async () => {
    try {
      // Chamar logout no servidor (para logs)
      const { logoutFn } = await import("@/lib/auth.functions");
      await logoutFn();
    } catch (error) {
      console.error("Erro ao fazer logout:", error);
    } finally {
      setAuthToken(null);
      setUser(null);
      setSessionWarning(false);
      navigate({ to: "/auth", replace: true });
    }
  }, [navigate]);

  const logout = useCallback(async () => {
    await handleLogout();
  }, [handleLogout]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <Ctx.Provider
      value={{
        user,
        isLoading: false,
        logout,
        sessionWarning,
        timeUntilExpire,
      }}
    >
      {/* Session Warning Dialog */}
      {sessionWarning && timeUntilExpire && (
        <SessionTimeoutWarning
          timeUntilExpire={timeUntilExpire}
          onLogout={logout}
        />
      )}

      {children}
    </Ctx.Provider>
  );
}

/**
 * Hook para usar o contexto de acesso
 */
export function useAccess(): AuthTokenPayload {
  const context = useContext(Ctx);
  if (!context) {
    throw new Error("useAccess deve ser usado dentro de AccessProvider");
  }
  return context.user;
}

/**
 * Hook para funcionalidades adicionais do acesso
 */
export function useAccessContext() {
  const context = useContext(Ctx);
  if (!context) {
    throw new Error("useAccessContext deve ser usado dentro de AccessProvider");
  }
  return context;
}

/**
 * Componente de aviso de timeout de sessão
 */
function SessionTimeoutWarning({
  timeUntilExpire,
  onLogout,
}: {
  timeUntilExpire: number;
  onLogout: () => Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const minutes = Math.ceil(timeUntilExpire / 60);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-lg p-6 max-w-sm mx-4">
        <h2 className="text-lg font-semibold mb-2 text-yellow-600">
          ⚠️ Sua sessão está expirando
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Você será desconectado em{" "}
          <span className="font-bold">{minutes} minuto(s)</span> por inatividade.
          Deseja continuar logado?
        </p>
        <div className="flex gap-3">
          <button
            onClick={async () => {
              await onLogout();
              setIsOpen(false);
            }}
            className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm font-medium"
          >
            Logout
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm font-medium"
          >
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
}
