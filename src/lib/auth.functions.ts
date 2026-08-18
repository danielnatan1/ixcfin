import { createServerFn, createMiddleware } from "@tanstack/react-start";

export interface IxcUser {
  login: string;
  nome: string;
  email?: string;
}

// Middleware para verificar sessão do usuário
export const requireIxcSession = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { requireSession } = await import("./session.server");
  const session = requireSession();
  const ixcUser: IxcUser = { login: session.login, nome: session.nome, email: session.email };
  return next({ context: { ixcUser } });
});

// Login function
export const loginFn = createServerFn({ method: "POST" })
  .inputValidator((d: { login: string; senha: string }) => {
    if (!d.login || !d.senha) throw new Error("Informe usuário e senha.");
    return d;
  })
  .handler(async ({ data }) => {
    const { verifyIxcCredentials } = await import("./ixc-auth.server");
    const { signSession } = await import("./session.server");

    const result = await verifyIxcCredentials(data.login, data.senha);
    if (!result.ok) {
      throw new Error(result.message ?? "Usuário ou senha inválidos.");
    }

    const token = signSession({ login: result.login!, nome: result.nome!, email: result.email });

    return { token, login: result.login!, nome: result.nome!, email: result.email };
  });

// Logout function
export const logoutFn = createServerFn({ method: "POST" }).handler(async () => ({ ok: true }));

// Get current user
export const meFn = createServerFn({ method: "GET" })
  .middleware([requireIxcSession])
  .handler(async ({ context }): Promise<IxcUser> => context.ixcUser);
