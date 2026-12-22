import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { hasPermission } from '@/config/permissions';
import {
  parseDataHora,
  removerImagemAviso,
  salvarImagemAviso,
} from '@/lib/avisos';

async function verificarAdmin() {
  const session = await getServerSession(authOptions);

  if (!session) {
    return { erro: NextResponse.json({ message: 'Não autenticado' }, { status: 401 }) };
  }
  if (!hasPermission(session.user.role, 'avisos')) {
    return { erro: NextResponse.json({ message: 'Sem permissão' }, { status: 403 }) };
  }
  return { session };
}

async function buscarAviso(id: number) {
  const [rows]: any = await db.query(`SELECT id, imagem FROM avisos WHERE id = ? LIMIT 1`, [id]);
  return rows[0] as { id: number; imagem: string } | undefined;
}

// Atualiza um aviso (somente admin) — multipart/form-data, imagem opcional
export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const { erro } = await verificarAdmin();
  if (erro) return erro;

  const { id } = await context.params;
  const avisoId = Number(id);
  if (Number.isNaN(avisoId)) {
    return NextResponse.json({ message: 'ID inválido' }, { status: 400 });
  }

  const aviso = await buscarAviso(avisoId);
  if (!aviso) {
    return NextResponse.json({ message: 'Aviso não encontrado' }, { status: 404 });
  }

  const form = await req.formData();

  // Alteração rápida apenas do status (ativar/desativar pela listagem)
  if (form.has('somente_status')) {
    await db.query(`UPDATE avisos SET ativo = ?, updated_at = NOW() WHERE id = ?`, [
      form.get('ativo') === '0' ? 0 : 1,
      avisoId,
    ]);
    return NextResponse.json({ message: 'Aviso atualizado com sucesso' });
  }

  const titulo = String(form.get('titulo') ?? '').trim();
  const dataInicio = parseDataHora(form.get('data_inicio'));
  const dataFim = parseDataHora(form.get('data_fim'));
  const ativo = form.get('ativo') === '0' ? 0 : 1;
  const exibirNovamente = form.get('exibir_novamente') === '1';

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

  let novaImagem: string | null = null;
  const arquivo = form.get('imagem');
  if (arquivo && typeof arquivo !== 'string' && arquivo.size > 0) {
    const resultado = await salvarImagemAviso(arquivo);
    if ('erro' in resultado) {
      return NextResponse.json({ message: resultado.erro }, { status: 400 });
    }
    novaImagem = resultado.url;
  }

  try {
    await db.query(
      `UPDATE avisos
          SET titulo = ?, imagem = ?, data_inicio = ?, data_fim = ?, ativo = ?, updated_at = NOW()
        WHERE id = ?`,
      [titulo.slice(0, 150), novaImagem ?? aviso.imagem, dataInicio, dataFim, ativo, avisoId],
    );

    if (exibirNovamente) {
      await db.query(`DELETE FROM avisos_dispensados WHERE aviso_id = ?`, [avisoId]);
    }

    if (novaImagem) {
      await removerImagemAviso(aviso.imagem);
    }

    return NextResponse.json({ message: 'Aviso atualizado com sucesso' });
  } catch (error) {
    console.error('Erro ao atualizar aviso', error);
    if (novaImagem) await removerImagemAviso(novaImagem);
    return NextResponse.json({ message: 'Erro ao atualizar aviso' }, { status: 500 });
  }
}

// Exclui um aviso (somente admin)
export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { erro } = await verificarAdmin();
  if (erro) return erro;

  const { id } = await context.params;
  const avisoId = Number(id);
  if (Number.isNaN(avisoId)) {
    return NextResponse.json({ message: 'ID inválido' }, { status: 400 });
  }

  const aviso = await buscarAviso(avisoId);
  if (!aviso) {
    return NextResponse.json({ message: 'Aviso não encontrado' }, { status: 404 });
  }

  try {
    await db.query(`DELETE FROM avisos_dispensados WHERE aviso_id = ?`, [avisoId]);
    await db.query(`DELETE FROM avisos WHERE id = ?`, [avisoId]);
    await removerImagemAviso(aviso.imagem);

    return NextResponse.json({ message: 'Aviso excluído com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir aviso', error);
    return NextResponse.json({ message: 'Erro ao excluir aviso' }, { status: 500 });
  }
}
