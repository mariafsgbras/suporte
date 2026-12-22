import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';

// Marca o aviso como "não visualizar novamente" para o usuário logado
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const avisoId = Number(id);
  if (Number.isNaN(avisoId)) {
    return NextResponse.json({ message: 'ID inválido' }, { status: 400 });
  }

  try {
    await db.query(
      `INSERT IGNORE INTO avisos_dispensados (aviso_id, usuario_id) VALUES (?, ?)`,
      [avisoId, Number(session.user.id)],
    );
    return NextResponse.json({ message: 'Ok' });
  } catch (error) {
    console.error('Erro ao dispensar aviso', error);
    return NextResponse.json({ message: 'Erro ao salvar preferência' }, { status: 500 });
  }
}
