import path from 'path';

// Pasta onde ficam as imagens enviadas pelo admin. Fica fora de /public porque o
// Next.js só serve arquivos de /public que já existiam no build; as imagens são
// entregues pela rota /api/avisos/imagem/[arquivo].
export const AVISOS_UPLOAD_DIR = path.join(process.cwd(), 'storage', 'avisos');
export const AVISOS_IMAGEM_PREFIXO = '/api/avisos/imagem/';

export const AVISOS_TIPOS_PERMITIDOS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
export const AVISOS_TAMANHO_MAXIMO = 5 * 1024 * 1024; // 5 MB

/** Indica se o erro do MySQL é de tabela inexistente (script database/avisos.sql não executado). */
export function tabelaAvisosInexistente(error: unknown) {
  return (error as { code?: string })?.code === 'ER_NO_SUCH_TABLE';
}

/** Converte o valor de um <input type="datetime-local"> para DATETIME do MySQL (ou null). */
export function parseDataHora(valor: FormDataEntryValue | null): string | null | 'invalida' {
  if (valor === null || typeof valor !== 'string' || valor.trim() === '') return null;
  const m = valor.trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/);
  if (!m) return 'invalida';
  return `${m[1]} ${m[2]}${m[3] ?? ':00'}`;
}

/** Campos formatados para a tela (evita conversões de fuso horário). */
export const AVISOS_SELECT = `
  a.id,
  a.titulo,
  a.imagem,
  DATE_FORMAT(a.data_inicio, '%Y-%m-%dT%H:%i') AS data_inicio,
  DATE_FORMAT(a.data_fim, '%Y-%m-%dT%H:%i') AS data_fim,
  a.ativo,
  DATE_FORMAT(a.created_at, '%Y-%m-%dT%H:%i') AS created_at
`;

/** Valida e grava a imagem enviada; retorna o caminho público ou uma mensagem de erro. */
export async function salvarImagemAviso(
  arquivo: FormDataEntryValue | null,
): Promise<{ url: string } | { erro: string }> {
  if (!arquivo || typeof arquivo === 'string' || arquivo.size === 0) {
    return { erro: 'Selecione uma imagem' };
  }

  const extensao = AVISOS_TIPOS_PERMITIDOS[arquivo.type];
  if (!extensao) {
    return { erro: 'Formato inválido. Use JPG, PNG, WEBP ou GIF' };
  }

  if (arquivo.size > AVISOS_TAMANHO_MAXIMO) {
    return { erro: 'A imagem deve ter no máximo 5 MB' };
  }

  const { mkdir, writeFile } = await import('fs/promises');
  await mkdir(AVISOS_UPLOAD_DIR, { recursive: true });

  const nome = `aviso-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;
  await writeFile(path.join(AVISOS_UPLOAD_DIR, nome), Buffer.from(await arquivo.arrayBuffer()));

  return { url: AVISOS_IMAGEM_PREFIXO + nome };
}

/** Remove do disco uma imagem enviada pelo admin (imagens de /public não são apagadas). */
export async function removerImagemAviso(url: string | null | undefined) {
  if (!url || !url.startsWith(AVISOS_IMAGEM_PREFIXO)) return;
  const nome = url.slice(AVISOS_IMAGEM_PREFIXO.length);
  if (!NOME_ARQUIVO_VALIDO.test(nome)) return;

  const { unlink } = await import('fs/promises');
  await unlink(path.join(AVISOS_UPLOAD_DIR, nome)).catch(() => undefined);
}

export const NOME_ARQUIVO_VALIDO = /^aviso-\d+-[a-z0-9]+\.(jpg|png|webp|gif)$/;
