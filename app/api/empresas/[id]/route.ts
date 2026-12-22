import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getServerSession } from "next-auth";
import { authOptions } from '@/lib/auth';
import { isCnpjInterno, MENSAGEM_CNPJ_INTERNO_ALTERAR } from '@/lib/perfilInterno';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }

  const { id } = await context.params;
  const empresaId = Number(id);

  const role = session.user.role;
    if (role === 'cliente' && session.user.empresa_id !== empresaId) {
      return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  if (Number.isNaN(empresaId)) {
    return NextResponse.json(
      ({ message: 'ID inválido' }),
      { status: 400 }
    );
  }

  const [rows]: any = await db.query(
    `
    SELECT
      e.id,
      e.nome AS name,
      e.cnpj AS cnpj,
      e.prioridade AS prioridade,
      DATE_FORMAT(e.data_inicio_prioridade, '%Y-%m-%d') AS data_inicio_prioridade,
      DATE_FORMAT(e.data_fim_prioridade, '%Y-%m-%d') AS data_fim_prioridade,
      (
        e.prioridade = '1'
        AND (e.data_inicio_prioridade IS NULL OR e.data_inicio_prioridade <= CURDATE())
        AND (e.data_fim_prioridade IS NULL OR e.data_fim_prioridade >= CURDATE())
      ) AS prioridade_ativa,
      e.created_at AS created_at
    FROM empresas e
    WHERE e.id = ?
    LIMIT 1
    `,
    [empresaId]
  );

  if (!rows.length) {
    return NextResponse.json(
      { message: 'Empresa não encontrada' },
      { status: 404 }
    );
  }

  return NextResponse.json(rows[0]);
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ message: 'Não autenticado' }, { status: 401 });
  }
  if (!['admin', 'atendente'].includes(session.user.role ?? '')) {
    return NextResponse.json({ message: 'Sem permissão' }, { status: 403 });
  }

  const { id } = await context.params;
  const empresaId = Number(id);

  if (Number.isNaN(empresaId)) {
    return NextResponse.json({ message: "ID inválido" }, { status: 400 });
  }

  const body = await req.json();
  const { name, cnpj, prioridade, data_inicio_prioridade, data_fim_prioridade } = body;
  const inicio = data_inicio_prioridade || null;
  const fim = data_fim_prioridade || null;

  if (inicio && fim && fim < inicio) {
    return NextResponse.json(
      { message: "A data fim não pode ser anterior à data início" },
      { status: 400 }
    );
  }

  try {
    // O CNPJ da SGBras define quem pode ser admin/atendente: ele não pode mudar
    // nem ser colocado em outra empresa. A tela sempre envia o CNPJ, então só
    // bloqueia quando ele realmente muda.
    if (typeof cnpj !== "undefined") {
      const [atuais]: any = await db.query(
        `SELECT cnpj FROM empresas WHERE id = ? LIMIT 1`,
        [empresaId]
      );
      const cnpjAtual = atuais[0]?.cnpj ?? '';
      const digitos = (valor: string | null | undefined) => (valor ?? '').replace(/\D/g, '');

      if (
        digitos(cnpj) !== digitos(cnpjAtual) &&
        (isCnpjInterno(cnpjAtual) || isCnpjInterno(cnpj))
      ) {
        return NextResponse.json({ message: MENSAGEM_CNPJ_INTERNO_ALTERAR }, { status: 400 });
      }
    }

    if (typeof name !== "undefined") {

      await db.query(
        `UPDATE empresas SET nome = ? WHERE id = ?`,
        [name, empresaId]
      );
    }

    if (typeof cnpj !== "undefined") {
        await db.query(`UPDATE empresas SET cnpj = ? WHERE id = ?`, [cnpj, empresaId]);
    }

    if (typeof prioridade !== "undefined") {
      const ligado = String(prioridade) === '1';
      await db.query(
        `UPDATE empresas 
        SET prioridade = ?, data_inicio_prioridade = ?, data_fim_prioridade = ?
        WHERE id = ?`,
        [ligado ? '1' : '0', ligado ? inicio : null, ligado ? fim : null, empresaId]
      );
    }

    return NextResponse.json({ message: "Cadastro atualizado com sucesso" });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: "Erro ao atualizar cadastro" },
      { status: 500 }
    );
  }
}
