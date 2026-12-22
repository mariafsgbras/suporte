import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { AVISOS_SELECT } from '@/lib/avisos';

// Avisos vigentes que o usuário logado ainda não marcou como "não visualizar novamente"
export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }

  try {

    const [rows] = await db.query(
      `
      SELECT ${AVISOS_SELECT}
      FROM avisos a
      WHERE a.ativo = 1
        AND (a.data_inicio IS NULL OR a.data_inicio <= NOW())
        AND (a.data_fim IS NULL OR a.data_fim > NOW())
        AND NOT EXISTS (
          SELECT 1 FROM avisos_dispensados d
          WHERE d.aviso_id = a.id AND d.usuario_id = ?
        )
      ORDER BY COALESCE(a.data_inicio, a.created_at) ASC, a.id ASC
      `,
      [Number(session.user.id)],
    );

    return NextResponse.json({ data: rows });
  } catch (error) {
    console.error('Erro ao buscar avisos ativos', error);
    return NextResponse.json({ data: [] });
  }
}
