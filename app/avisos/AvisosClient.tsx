'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MdAdd, MdDelete, MdEdit } from 'react-icons/md';
import { Layout } from '@/components/Layout';
import { ConfirmModal } from '@/components/ConfirmModal';

interface Aviso {
  id: number;
  titulo: string;
  imagem: string;
  data_inicio: string | null;
  data_fim: string | null;
  ativo: 0 | 1;
  created_at: string;
  dispensados: number;
}

type FormState = {
  titulo: string;
  data_inicio: string;
  data_fim: string;
  ativo: boolean;
  exibir_novamente: boolean;
  imagem: File | null;
};

const FORM_VAZIO: FormState = {
  titulo: '',
  data_inicio: '',
  data_fim: '',
  ativo: true,
  exibir_novamente: false,
  imagem: null,
};

function agoraLocal() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatarData(valor: string | null) {
  if (!valor) return null;
  const [data, hora] = valor.split('T');
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a} ${hora}`;
}

function situacao(aviso: Aviso) {
  const agora = agoraLocal();
  if (!aviso.ativo) return { label: 'Inativo', color: 'bg-gray-100 text-gray-500' };
  if (aviso.data_fim && aviso.data_fim <= agora)
    return { label: 'Encerrado', color: 'bg-red-50 text-red-600' };
  if (aviso.data_inicio && aviso.data_inicio > agora)
    return { label: 'Agendado', color: 'bg-yellow-50 text-yellow-700' };
  return { label: 'Em exibição', color: 'bg-green-50 text-green-700' };
}

export default function AvisosClient() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [loading, setLoading] = useState(false);

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Aviso | null>(null);
  const [form, setForm] = useState<FormState>(FORM_VAZIO);
  const [preview, setPreview] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [excluir, setExcluir] = useState<Aviso | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    fetchAvisos();
  }, []);

  useEffect(() => {
    if (!form.imagem) return;
    const url = URL.createObjectURL(form.imagem);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.imagem]);

  async function fetchAvisos() {
    setLoading(true);
    try {
      const res = await fetch('/api/avisos');
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      setAvisos(json.data);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao carregar avisos');
    } finally {
      setLoading(false);
    }
  }

  function abrirNovo() {
    setEditando(null);
    setForm(FORM_VAZIO);
    setPreview(null);
    setFormAberto(true);
  }

  function abrirEdicao(aviso: Aviso) {
    setEditando(aviso);
    setForm({
      titulo: aviso.titulo,
      data_inicio: aviso.data_inicio ?? '',
      data_fim: aviso.data_fim ?? '',
      ativo: aviso.ativo === 1,
      exibir_novamente: false,
      imagem: null,
    });
    setPreview(aviso.imagem);
    setFormAberto(true);
  }

  function fecharForm() {
    setFormAberto(false);
    setEditando(null);
    setForm(FORM_VAZIO);
    setPreview(null);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();

    if (!form.titulo.trim()) {
      toast.error('Informe o título do aviso');
      return;
    }
    if (!editando && !form.imagem) {
      toast.error('Selecione uma imagem');
      return;
    }
    if (form.data_inicio && form.data_fim && form.data_fim <= form.data_inicio) {
      toast.error('A data de fim deve ser posterior à data de início');
      return;
    }

    const body = new FormData();
    body.append('titulo', form.titulo.trim());
    body.append('data_inicio', form.data_inicio);
    body.append('data_fim', form.data_fim);
    body.append('ativo', form.ativo ? '1' : '0');
    if (form.exibir_novamente) body.append('exibir_novamente', '1');
    if (form.imagem) body.append('imagem', form.imagem);

    setSalvando(true);
    try {
      const res = await fetch(editando ? `/api/avisos/${editando.id}` : '/api/avisos', {
        method: editando ? 'PUT' : 'POST',
        body,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);

      toast.success(json.message);
      fecharForm();
      fetchAvisos();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar aviso');
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(aviso: Aviso) {
    const body = new FormData();
    body.append('somente_status', '1');
    body.append('ativo', aviso.ativo ? '0' : '1');

    const res = await fetch(`/api/avisos/${aviso.id}`, { method: 'PUT', body });
    if (res.ok) {
      toast.success(aviso.ativo ? 'Aviso desativado' : 'Aviso ativado');
      fetchAvisos();
    } else {
      toast.error('Erro ao atualizar aviso');
    }
  }

  async function confirmarExclusao() {
    if (!excluir) return;
    setExcluindo(true);
    try {
      const res = await fetch(`/api/avisos/${excluir.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      toast.success(json.message);
      setExcluir(null);
      fetchAvisos();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao excluir aviso');
    } finally {
      setExcluindo(false);
    }
  }

  const inputClass =
    'w-full px-3 py-2 text-gray-700 rounded border focus:outline-none focus:ring-2 focus:ring-green-600';

  return (
    <Layout>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl text-gray-800 font-semibold">Avisos</h1>
          <p className="text-sm text-gray-500">
            Comunicados exibidos aos usuários ao acessar o suporte.
          </p>
        </div>

        <button
          onClick={abrirNovo}
          className="flex items-center gap-1 bg-[#3f7a49] text-white px-4 py-2 rounded text-sm hover:bg-[#356a3e]"
        >
          <MdAdd size={18} /> Novo aviso
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500">Carregando avisos...</p>
      ) : avisos.length === 0 ? (
        <p className="text-gray-500">Nenhum aviso cadastrado.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {avisos.map((aviso) => {
            const st = situacao(aviso);
            return (
              <div key={aviso.id} className="flex gap-4 rounded border bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={aviso.imagem}
                  alt={aviso.titulo}
                  className="shrink-0 rounded border bg-gray-50"
                  style={{ width: 96, height: 160, objectFit: 'contain' }}
                />

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-gray-800 break-words">{aviso.titulo}</h2>
                    <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${st.color}`}>
                      {st.label}
                    </span>
                  </div>

                  <dl className="mt-2 space-y-1 text-sm text-gray-500">
                    <div>
                      <dt className="inline font-medium text-gray-600">Início: </dt>
                      <dd className="inline">
                        {formatarData(aviso.data_inicio) ?? 'Imediato'}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline font-medium text-gray-600">Fim: </dt>
                      <dd className="inline">{formatarData(aviso.data_fim) ?? 'Indeterminado'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-medium text-gray-600">
                        Marcaram &quot;não ver novamente&quot;:{' '}
                      </dt>
                      <dd className="inline">{aviso.dispensados}</dd>
                    </div>
                  </dl>

                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    <button
                      onClick={() => abrirEdicao(aviso)}
                      className="flex items-center gap-1 rounded border px-2 py-1 text-sm text-gray-600 hover:bg-gray-100"
                    >
                      <MdEdit size={16} /> Editar
                    </button>
                    <button
                      onClick={() => alternarAtivo(aviso)}
                      className="rounded border px-2 py-1 text-sm text-gray-600 hover:bg-gray-100"
                    >
                      {aviso.ativo ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      onClick={() => setExcluir(aviso)}
                      className="flex items-center gap-1 rounded border px-2 py-1 text-sm text-red-600 hover:bg-red-50"
                    >
                      <MdDelete size={16} /> Excluir
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {formAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={salvar}
            className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-lg"
          >
            <h2 className="border-b px-6 py-4 text-lg font-semibold text-gray-800">
              {editando ? 'Editar aviso' : 'Novo aviso'}
            </h2>

            <div className="flex flex-col gap-6 overflow-y-auto px-6 py-4 sm:flex-row">
              <div className="flex shrink-0 flex-col items-center gap-2">
                <div
                  className="flex items-center justify-center overflow-hidden rounded border bg-gray-50"
                  style={{ width: 144, height: 256 }}
                >
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={preview}
                      alt="Pré-visualização"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <span className="px-2 text-center text-xs text-gray-400">
                      Pré-visualização
                    </span>
                  )}
                </div>
                <label className="cursor-pointer rounded border px-3 py-1 text-sm text-gray-600 hover:bg-gray-100">
                  {preview ? 'Trocar imagem' : 'Selecionar imagem'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) =>
                      setForm((f) => ({ ...f, imagem: e.target.files?.[0] ?? null }))
                    }
                  />
                </label>
                <span className="max-w-36 text-center text-xs text-gray-400">
                  JPG, PNG, WEBP ou GIF até 5 MB
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-600">Título</label>
                  <input
                    type="text"
                    maxLength={150}
                    value={form.titulo}
                    onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                    placeholder="Ex.: Recesso de fim de ano"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-600">
                    Exibir a partir de
                  </label>
                  <input
                    type="datetime-local"
                    value={form.data_inicio}
                    onChange={(e) => setForm((f) => ({ ...f, data_inicio: e.target.value }))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-400">Em branco: exibe imediatamente.</p>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-600">Exibir até</label>
                  <input
                    type="datetime-local"
                    value={form.data_fim}
                    onChange={(e) => setForm((f) => ({ ...f, data_fim: e.target.value }))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-400">Em branco: indeterminado.</p>
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={form.ativo}
                    onChange={(e) => setForm((f) => ({ ...f, ativo: e.target.checked }))}
                    className="h-4 w-4 accent-[#3f7a49]"
                  />
                  Ativo
                </label>

                {editando && editando.dispensados > 0 && (
                  <label className="flex items-start gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={form.exibir_novamente}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, exibir_novamente: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 accent-[#3f7a49]"
                    />
                    Exibir novamente para os {editando.dispensados} usuário(s) que marcaram
                    &quot;não visualizar novamente&quot;
                  </label>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-4">
              <button
                type="button"
                onClick={fecharForm}
                disabled={salvando}
                className="rounded border px-4 py-2 text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className={`rounded px-4 py-2 text-white ${
                  salvando ? 'bg-gray-400' : 'bg-[#3f7a49] hover:bg-[#356a3e]'
                }`}
              >
                {salvando ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={!!excluir}
        title="Excluir aviso"
        message={`Deseja excluir o aviso "${excluir?.titulo ?? ''}"? Esta ação não pode ser desfeita.`}
        confirmText="Excluir"
        loading={excluindo}
        onConfirm={confirmarExclusao}
        onCancel={() => setExcluir(null)}
      />
    </Layout>
  );
}
