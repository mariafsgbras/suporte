import { db } from '@/lib/db';

// CNPJs que não podem ser usados no cadastro público (ex.: a própria SGBras).
// Defina em CNPJS_BLOQUEADOS_CADASTRO, separados por vírgula (com ou sem máscara).
export const MENSAGEM_CNPJ_BLOQUEADO =
  'Este CNPJ não pode ser usado no cadastro público. Entre em contato com o suporte.';

function somenteDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

function cnpjsBloqueados(): string[] {
  return (process.env.CNPJS_BLOQUEADOS_CADASTRO ?? '')
    .split(',')
    .map(somenteDigitos)
    .filter(Boolean);
}

export function isCnpjBloqueado(cnpj: string | null | undefined): boolean {
  const digitos = somenteDigitos(cnpj);
  return digitos.length > 0 && cnpjsBloqueados().includes(digitos);
}

export async function isEmpresaBloqueada(empresaId: number | string): Promise<boolean> {
  const [rows]: any = await db.query(
    'SELECT cnpj FROM empresas WHERE id = ? LIMIT 1',
    [empresaId]
  );
  return rows.length > 0 && isCnpjBloqueado(rows[0].cnpj);
}
