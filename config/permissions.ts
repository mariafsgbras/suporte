import { UserRole } from "@/types/role";

export const ROLE_PERMISSIONS = {
  admin: {
    chamados: true,
    chamadosTodos: true,
    novoChamado: true,
    wiki: true,
    usuarios: true,
    criarUsuario: true,
    empresas: true,
    dashboard: true,
    relatorios: true,
    avisos: true,
  },
  atendente: {
    chamados: true,
    chamadosTodos: true,
    novoChamado: true,
    wiki: true,
    usuarios: true,
    criarUsuario: false,
    empresas: true,
    dashboard: true,
    relatorios: true,
    avisos: false,
  },
  cliente: {
    chamados: true,
    chamadosTodos: false,
    novoChamado: true,
    wiki: true,
    usuarios: false,
    criarUsuario: false,
    empresas: false,
    dashboard: false,
    relatorios: false,
    avisos: false,
  },
} as const;

export type Permission = keyof typeof ROLE_PERMISSIONS.admin;

export function hasPermission(role: UserRole, permission: Permission) {
  return ROLE_PERMISSIONS[role][permission];
}