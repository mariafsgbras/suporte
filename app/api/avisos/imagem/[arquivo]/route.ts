import path from 'path';
import { readFile } from 'fs/promises';
import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AVISOS_UPLOAD_DIR, NOME_ARQUIVO_VALIDO } from '@/lib/avisos';

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

// Entrega as imagens de avisos enviadas pelo admin (pasta storage/avisos)
export async function GET(_req: Request, context: { params: Promise<{ arquivo: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }

  const { arquivo } = await context.params;
  if (!NOME_ARQUIVO_VALIDO.test(arquivo)) {
    return NextResponse.json({ message: 'Arquivo inválido' }, { status: 400 });
  }

  try {
    const conteudo = await readFile(path.join(AVISOS_UPLOAD_DIR, arquivo));
    const extensao = arquivo.split('.').pop() as string;

    return new NextResponse(new Uint8Array(conteudo), {
      headers: {
        'Content-Type': CONTENT_TYPES[extensao] ?? 'application/octet-stream',
        // O nome do arquivo é único, então pode ficar em cache
        'Cache-Control': 'private, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ message: 'Imagem não encontrada' }, { status: 404 });
  }
}
