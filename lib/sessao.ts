// Configuração da sessão (ver .env): duração máxima e intervalo de revalidação no banco.
function numeroEnv(nome: string, padrao: number): number {
  const valor = Number(process.env[nome]);
  return Number.isFinite(valor) && valor > 0 ? valor : padrao;
}

// Tempo máximo desde o login, em segundos. Depois disso o usuário precisa entrar de novo.
export const SESSAO_DURACAO_SEGUNDOS = numeroEnv('SESSAO_DURACAO_DIAS', 7) * 24 * 60 * 60;

// De quanto em quanto tempo o usuário é conferido no banco (ativo, perfil, empresa), em segundos.
export const SESSAO_REVALIDAR_SEGUNDOS = numeroEnv('SESSAO_REVALIDAR_MINUTOS', 5) * 60;

export function sessaoExpirada(loginAt: unknown): boolean {
  if (typeof loginAt !== 'number') return false;
  return Date.now() / 1000 - loginAt > SESSAO_DURACAO_SEGUNDOS;
}
