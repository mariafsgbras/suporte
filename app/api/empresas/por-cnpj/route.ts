import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { hasPermission } from '@/config/permissions';

// Busca uma empresa pelo CNPJ para o cadastro de usuários (somente admin).
// Diferente de /api/cadastro/empresa, não aplica o bloqueio do cadastro público,
// para que o admin consiga criar usuários em qualquer empresa.
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }
  if (!hasPermission(session.user.role, 'criarUsuario')) {
    return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  const cnpj = (req.nextUrl.searchParams.get('cnpj') ?? '').replace(/\D/g, '');

  if (cnpj.length !== 14) {
    return NextResponse.json({ message: 'CNPJ inválido' }, { status: 400 });
  }

  try {
    // O CNPJ pode estar salvo com ou sem máscara.
    const [rows]: any = await db.query(
      `
      SELECT id, nome, cnpj
      FROM empresas
      WHERE REPLACE(REPLACE(REPLACE(cnpj, '.', ''), '/', ''), '-', '') = ?
      LIMIT 1
      `,
      [cnpj]
    );

    if (rows.length === 0) {
      return NextResponse.json({ message: 'Empresa não encontrada' }, { status: 404 });
    }

    return NextResponse.json({ empresa: rows[0] });
  } catch (error) {
    console.error('Erro ao buscar empresa por CNPJ', error);
    return NextResponse.json({ message: 'Erro ao buscar empresa' }, { status: 500 });
  }
}
