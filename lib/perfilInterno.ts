// Usuários desta empresa (SGBras) só podem ser admin ou atendente,
// e somente ela pode ter usuários com esses perfis.
export const CNPJ_EMPRESA_INTERNA = '23.773.901/0001-11';

export const MENSAGEM_PERFIL_INTERNO =
  `Somente usuários do CNPJ ${CNPJ_EMPRESA_INTERNA} podem ser atendentes ou administradores.`;

export const MENSAGEM_CLIENTE_INTERNO =
  `Usuários do CNPJ ${CNPJ_EMPRESA_INTERNA} não podem ter o perfil cliente.`;

export function isCnpjInterno(cnpj: string | null | undefined): boolean {
  return (cnpj ?? '').replace(/\D/g, '') === CNPJ_EMPRESA_INTERNA.replace(/\D/g, '');
}

export function perfilPermitidoParaCnpj(role: string, cnpj: string | null | undefined): boolean {
  return isCnpjInterno(cnpj) ? role !== 'cliente' : role === 'cliente';
}

// Mensagem de erro para um perfil que não é permitido na empresa.
export function mensagemPerfilNaoPermitido(cnpj: string | null | undefined): string {
  return isCnpjInterno(cnpj) ? MENSAGEM_CLIENTE_INTERNO : MENSAGEM_PERFIL_INTERNO;
}

export const MENSAGEM_CNPJ_INTERNO_ALTERAR =
  `O CNPJ ${CNPJ_EMPRESA_INTERNA} não pode ser alterado nem usado em outra empresa.`;
