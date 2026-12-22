import { NextResponse, NextRequest } from 'next/server';
import { getServerSession } from "next-auth";
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { hasPermission } from '@/config/permissions';
import { mensagemPerfilNaoPermitido, perfilPermitidoParaCnpj } from '@/lib/perfilInterno';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session){
    return NextResponse.json(
      { error: "Não autenticado"},
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);

  const page = Number(searchParams.get('page') ?? 1);
  const limit = Number(searchParams.get('limit') ?? 20);
  const search = searchParams.get('search');

  const empresaId = searchParams.get('empresa_id');

  const offset = (page - 1) * limit;

  let baseQuery = `
    FROM usuarios u
    JOIN empresas e ON e.id = u.empresa_id`;

  const whereClauses: string[] = [];
  const params: any[] = [];

  if (empresaId) {
    whereClauses.push('u.empresa_id = ?');
    params.push(Number(empresaId));
  }
  
  if (search && search.trim() !=='') {
    whereClauses.push(`
      (
        u.id LIKE ? OR
        u.nome LIKE ? OR
        u.ativo LIKE ? OR
        e.nome LIKE ?
      )
    `);

    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm, searchTerm);
  }

  const whereSQL = whereClauses.length
    ? ' WHERE ' + whereClauses.join(' AND ')
    : '';

  const [countRows]: any = await db.query(
    `SELECT COUNT(*) as total ${baseQuery} ${whereSQL}`,
    params
  );

  const total = countRows[0].total;

  const [rows] = await db.query(`
    SELECT 
      u.id,
      u.nome,
      u.ativo,
      e.nome AS empresa
    ${baseQuery}
    ${whereSQL}
    ORDER BY u.id ASC
    LIMIT ? OFFSET ?
    `,
    [...params, limit, offset]
  );
  
  return NextResponse.json({
    data: rows,
    total,
    page,
    limit,
  });
}

const ROLES_VALIDAS = ['admin', 'atendente', 'cliente'] as const;
type RoleValida = (typeof ROLES_VALIDAS)[number];

// Cria um usuário (somente admin)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }
  if (!hasPermission(session.user.role, 'criarUsuario')) {
    return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  try {
    const body = await req.json();

    const nome = String(body.nome ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const telefone = String(body.telefone ?? '').trim() || null;
    const senha = String(body.senha ?? '');
    const empresaId = Number(body.empresa_id);
    const role = String(body.role ?? '') as RoleValida;

    if (!nome || !email || !senha || !empresaId || !role) {
      return NextResponse.json(
        { message: 'Dados obrigatórios não informados' },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ message: 'Email inválido' }, { status: 400 });
    }
    if (senha.length < 6) {
      return NextResponse.json(
        { message: 'A senha deve ter pelo menos 6 caracteres' },
        { status: 400 }
      );
    }
    if (!ROLES_VALIDAS.includes(role)) {
      return NextResponse.json({ message: 'Perfil inválido' }, { status: 400 });
    }

    const [empresas]: any = await db.query(
      'SELECT id, cnpj FROM empresas WHERE id = ? LIMIT 1',
      [empresaId]
    );
    if (empresas.length === 0) {
      return NextResponse.json({ message: 'Empresa não encontrada' }, { status: 400 });
    }
    if (!perfilPermitidoParaCnpj(role, empresas[0].cnpj)) {
      return NextResponse.json(
        { message: mensagemPerfilNaoPermitido(empresas[0].cnpj) },
        { status: 400 }
      );
    }

    // O login é feito só pelo email, então ele não pode se repetir entre empresas.
    const [existentes]: any = await db.query(
      'SELECT id FROM usuarios WHERE email = ? LIMIT 1',
      [email]
    );
    if (existentes.length > 0) {
      return NextResponse.json({ message: 'Email já cadastrado' }, { status: 409 });
    }

    const senha_hash = await bcrypt.hash(senha, 10);

    const [result]: any = await db.query(
      `
      INSERT INTO usuarios (
        empresa_id,
        nome,
        email,
        telefone,
        senha_hash,
        role,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NOW())
      `,
      [empresaId, nome, email, telefone, senha_hash, role]
    );

    const usuarioId = result.insertId;

    // Assim como no cadastro público, o cliente fica vinculado ao solicitante da empresa.
    if (role === 'cliente') {
      const [[solicitante]]: any = await db.query(
        'SELECT id FROM solicitantes WHERE empresa_id = ? AND email = ? LIMIT 1',
        [empresaId, email]
      );

      if (solicitante) {
        await db.query(
          `
          UPDATE solicitantes
          SET
            usuario_id = ?,
            nome = CASE
              WHEN TRIM(nome) = '' OR nome IS NULL THEN ?
              ELSE nome
            END,
            telefone = COALESCE(telefone, ?)
          WHERE id = ?
          `,
          [usuarioId, nome, telefone, solicitante.id]
        );
      } else {
        await db.query(
          `
          INSERT INTO solicitantes (
            empresa_id,
            usuario_id,
            nome,
            email,
            telefone,
            created_at
          ) VALUES (?, ?, ?, ?, ?, NOW())
          `,
          [empresaId, usuarioId, nome, email, telefone]
        );
      }
    }

    return NextResponse.json({ id: usuarioId }, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ message: 'Email já cadastrado' }, { status: 409 });
    }
    console.error('Erro ao criar usuário', code ?? (error as Error)?.message);
    return NextResponse.json({ message: 'Erro ao criar usuário' }, { status: 500 });
  }
}
