/**
 * RBAC (Role-Based Access Control)
 * Sistema de roles e permissões para controlar acesso ao sistema
 */

/**
 * Roles disponíveis
 */
export type UserRole = "admin" | "supervisor" | "operator" | "viewer";

/**
 * Permissões disponíveis
 */
export type Permission =
  | "view_dashboard"
  | "view_pagamentos"
  | "view_clientes"
  | "view_boletos"
  | "view_relatorios"
  | "create_pagamentos"
  | "update_pagamentos"
  | "delete_pagamentos"
  | "process_pagamentos"
  | "create_boletos"
  | "update_boletos"
  | "cancel_boletos"
  | "export_relatorios"
  | "view_audit_log"
  | "manage_usuarios"
  | "manage_roles"
  | "manage_settings"
  | "*"; // Todas as permissões

/**
 * Mapeamento de roles para permissões
 */
export const rolePermissions: Record<UserRole, Permission[]> = {
  admin: ["*"], // Todas as permissões

  supervisor: [
    "view_dashboard",
    "view_pagamentos",
    "view_clientes",
    "view_boletos",
    "view_relatorios",
    "create_pagamentos",
    "update_pagamentos",
    "process_pagamentos",
    "create_boletos",
    "update_boletos",
    "export_relatorios",
    "view_audit_log",
  ],

  operator: [
    "view_dashboard",
    "view_pagamentos",
    "view_clientes",
    "view_boletos",
    "create_pagamentos",
    "process_pagamentos",
    "create_boletos",
  ],

  viewer: [
    "view_dashboard",
    "view_pagamentos",
    "view_clientes",
    "view_boletos",
    "view_relatorios",
  ],
};

/**
 * Descrições de permissões para UI
 */
export const permissionDescriptions: Record<Permission, string> = {
  view_dashboard: "Visualizar dashboard",
  view_pagamentos: "Visualizar pagamentos",
  view_clientes: "Visualizar clientes",
  view_boletos: "Visualizar boletos",
  view_relatorios: "Visualizar relatórios",
  create_pagamentos: "Criar pagamentos",
  update_pagamentos: "Atualizar pagamentos",
  delete_pagamentos: "Deletar pagamentos",
  process_pagamentos: "Processar pagamentos",
  create_boletos: "Criar boletos",
  update_boletos: "Atualizar boletos",
  cancel_boletos: "Cancelar boletos",
  export_relatorios: "Exportar relatórios",
  view_audit_log: "Visualizar logs de auditoria",
  manage_usuarios: "Gerenciar usuários",
  manage_roles: "Gerenciar roles",
  manage_settings: "Gerenciar configurações",
  "*": "Acesso total",
};

/**
 * Usuário com informações de role e permissões
 */
export interface UserWithRole {
  id: string;
  login: string;
  nome: string;
  email?: string;
  role: UserRole;
  permissions: Permission[];
}

/**
 * Verifica se um usuário tem uma permissão específica
 */
export function hasPermission(
  user: UserWithRole | { permissions: Permission[] },
  permission: Permission
): boolean {
  // Wildcard "*" concede todas as permissões
  if (user.permissions.includes("*")) {
    return true;
  }

  return user.permissions.includes(permission);
}

/**
 * Verifica se um usuário tem TODAS as permissões especificadas
 */
export function hasAllPermissions(
  user: UserWithRole | { permissions: Permission[] },
  permissions: Permission[]
): boolean {
  return permissions.every((p) => hasPermission(user, p));
}

/**
 * Verifica se um usuário tem ALGUMA das permissões especificadas
 */
export function hasAnyPermission(
  user: UserWithRole | { permissions: Permission[] },
  permissions: Permission[]
): boolean {
  return permissions.some((p) => hasPermission(user, p));
}

/**
 * Obtém permissões de um role
 */
export function getPermissionsForRole(role: UserRole): Permission[] {
  return rolePermissions[role];
}

/**
 * Cria usuário com permissões automáticas
 */
export function createUserWithRole(
  id: string,
  login: string,
  nome: string,
  role: UserRole,
  email?: string
): UserWithRole {
  return {
    id,
    login,
    nome,
    email,
    role,
    permissions: getPermissionsForRole(role),
  };
}

/**
 * Valida se um role é válido
 */
export function isValidRole(role: unknown): role is UserRole {
  return ["admin", "supervisor", "operator", "viewer"].includes(
    String(role).toLowerCase()
  );
}

/**
 * Middleware para verificar permissão (use em serverFn)
 */
export function requirePermission(permission: Permission) {
  return (user: UserWithRole) => {
    if (!hasPermission(user, permission)) {
      throw new Error(
        `Permissão negada. Você não tem acesso a: ${permissionDescriptions[permission] || permission}`
      );
    }
  };
}

/**
 * Middleware para verificar role mínimo
 */
export function requireRole(minimumRole: UserRole) {
  const roleHierarchy: Record<UserRole, number> = {
    viewer: 0,
    operator: 1,
    supervisor: 2,
    admin: 3,
  };

  return (user: UserWithRole) => {
    if (roleHierarchy[user.role] < roleHierarchy[minimumRole]) {
      throw new Error(
        `Acesso negado. Você precisa ser pelo menos ${minimumRole}`
      );
    }
  };
}

/**
 * Exemplo de uso em serverFn:
 *
 * import { requirePermission } from "@/lib/permissions";
 *
 * export const createPaymentFn = createServerFn({ method: "POST" })
 *   .middleware([requireIxcSession])
 *   .handler(async ({ context }) => {
 *     // Verificar permissão
 *     requirePermission("create_pagamentos")(context.ixcUser);
 *
 *     // Processar...
 *   });
 */

/**
 * Exemplo em React (client-side):
 *
 * import { useAccess } from "@/contexts/access";
 * import { hasPermission } from "@/lib/permissions";
 *
 * function PaymentForm() {
 *   const user = useAccess();
 *
 *   if (!hasPermission(user, "create_pagamentos")) {
 *     return <div>Acesso negado</div>;
 *   }
 *
 *   return <form>...</form>;
 * }
 */
