import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { hasPermission } from '@/config/permissions';
import {
  AVISOS_SELECT,
  parseDataHora,
  removerImagemAviso,
  salvarImagemAviso,
  tabelaAvisosInexistente,
} from '@/lib/avisos';

// Lista todos os avisos (somente admin)
export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }
  if (!hasPermission(session.user.role, 'avisos')) {
    return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  try {

    const [rows] = await db.query(`
      SELECT
        ${AVISOS_SELECT},
        (SELECT COUNT(*) FROM avisos_dispensados d WHERE d.aviso_id = a.id) AS dispensados
      FROM avisos a
      ORDER BY COALESCE(a.data_inicio, a.created_at) DESC, a.id DESC
    `);

    return NextResponse.json({ data: rows });
  } catch (error) {
    console.error('Erro ao listar avisos', error);
    const message = tabelaAvisosInexistente(error)
      ? 'Tabelas de avisos não encontradas. Execute o script database/avisos.sql'
      : 'Erro ao listar avisos';
    return NextResponse.json({ message }, { status: 500 });
  }
}

// Cadastra um novo aviso (somente admin) — multipart/form-data
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }
  if (!hasPermission(session.user.role, 'avisos')) {
    return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  const form = await req.formData();

  const titulo = String(form.get('titulo') ?? '').trim();
  const dataInicio = parseDataHora(form.get('data_inicio'));
  const dataFim = parseDataHora(form.get('data_fim'));
  const ativo = form.get('ativo') === '0' ? 0 : 1;

  if (!titulo) {
    return NextResponse.json({ message: 'Informe o título do aviso' }, { status: 400 });
  }
  if (dataInicio === 'invalida' || dataFim === 'invalida') {
    return NextResponse.json({ message: 'Data inválida' }, { status: 400 });
  }
  if (dataInicio && dataFim && dataFim <= dataInicio) {
    return NextResponse.json(
      { message: 'A data de fim deve ser posterior à data de início' },
      { status: 400 },
    );
  }

  const imagem = await salvarImagemAviso(form.get('imagem'));
  if ('erro' in imagem) {
    return NextResponse.json({ message: imagem.erro }, { status: 400 });
  }

  try {

    const [result]: any = await db.query(
      `INSERT INTO avisos (titulo, imagem, data_inicio, data_fim, ativo, criado_por)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [titulo.slice(0, 150), imagem.url, dataInicio, dataFim, ativo, Number(session.user.id)],
    );

    return NextResponse.json({ message: 'Aviso cadastrado com sucesso', id: result.insertId });
  } catch (error) {
    console.error('Erro ao cadastrar aviso', error);
    await removerImagemAviso(imagem.url);
    return NextResponse.json({ message: 'Erro ao cadastrar aviso' }, { status: 500 });
  }
}
