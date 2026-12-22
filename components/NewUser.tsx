'use client';

import { FormEvent, useEffect, useState } from 'react';
import { IMaskInput } from 'react-imask';
import { mensagemPerfilNaoPermitido, perfilPermitidoParaCnpj } from '@/lib/perfilInterno';

type Perfil = 'admin' | 'atendente' | 'cliente';

type Empresa = {
  id: number;
  nome: string;
  cnpj: string;
};

type NewUserProps = {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

const inputClass =
  'w-full px-3 py-2 text-gray-700 bg-white rounded border focus:outline-none focus:ring-2 focus:ring-green-600 mb-4';
const labelClass = 'block text-sm font-medium text-gray-600 mb-1 mt-3';

export function NewUserModal({
  open,
  title,
  message,
  confirmText = 'Criar conta',
  cancelText = 'Cancelar',
  onConfirm,
  onCancel,
}: NewUserProps) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');
  const [password, setPassword] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [buscandoEmpresa, setBuscandoEmpresa] = useState(false);
  const [erroEmpresa, setErroEmpresa] = useState('');
  const [perfil, setPerfil] = useState<Perfil | ''>('');

  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  function limpar() {
    setNome('');
    setEmail('');
    setTelefone('');
    setPassword('');
    setCnpj('');
    setEmpresa(null);
    setErroEmpresa('');
    setPerfil('');
    setError('');
  }

  function cancelar() {
    limpar();
    onCancel();
  }

  useEffect(() => {
    if (!open) limpar();
  }, [open]);

  // Busca a empresa assim que o CNPJ estiver completo.
  useEffect(() => {
    const digitos = cnpj.replace(/\D/g, '');
    setEmpresa(null);
    setErroEmpresa('');

    if (digitos.length !== 14) return;

    let cancelado = false;

    async function buscarEmpresa() {
      try {
        setBuscandoEmpresa(true);
        const res = await fetch(`/api/empresas/por-cnpj?cnpj=${digitos}`);
        const data = await res.json();

        if (cancelado) return;

        if (!res.ok) {
          setErroEmpresa(data.message ?? 'Empresa não encontrada');
          return;
        }

        setEmpresa(data.empresa);
        // SGBras só tem admin/atendente; as outras empresas só têm clientes.
        setPerfil((atual) =>
          atual && !perfilPermitidoParaCnpj(atual, data.empresa.cnpj) ? '' : atual
        );
      } catch {
        if (!cancelado) setErroEmpresa('Erro ao buscar empresa');
      } finally {
        if (!cancelado) setBuscandoEmpresa(false);
      }
    }

    buscarEmpresa();

    return () => {
      cancelado = true;
    };
  }, [cnpj]);

  // Enquanto a empresa não é conhecida, deixa escolher; a regra vale quando ela é localizada.
  const perfilLiberado = (p: Perfil) => !empresa || perfilPermitidoParaCnpj(p, empresa.cnpj);

  const podeCriar = !!nome.trim() && !!email.trim() && !!password && !!empresa && !!perfil;

  async function createAccount(e: FormEvent) {
    e.preventDefault();
    if (!podeCriar || creating) return;

    try {
      setCreating(true);
      setError('');

      const res = await fetch('/api/usuarios', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim(),
          telefone,
          senha: password,
          empresa_id: empresa!.id,
          role: perfil,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message ?? 'Erro ao criar usuário');
      }

      limpar();
      onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar usuário');
    } finally {
      setCreating(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={createAccount}
        className="bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-lg"
      >
        <h2 className="text-lg font-semibold text-gray-800 mb-2">{title}</h2>

        <p className="text-sm text-gray-600 mb-4">{message}</p>

        <label className={labelClass}>Nome</label>
        <input
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className={inputClass}
          required
        />

        <label className={labelClass}>Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          required
        />

        <label className={labelClass}>Telefone (opcional)</label>
        <IMaskInput
          mask="(00)00000-0000"
          value={telefone}
          onAccept={(value: string) => setTelefone(value)}
          className={inputClass}
        />

        <label className={labelClass}>Senha</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          minLength={6}
          autoComplete="new-password"
          required
        />

        <label className={labelClass}>CNPJ da empresa</label>
        <IMaskInput
          mask="00.000.000/0000-00"
          value={cnpj}
          onAccept={(value: string) => setCnpj(value)}
          className={inputClass}
          required
        />

        <label className={labelClass}>Empresa</label>
        <p className="text-sm min-h-5">
          {buscandoEmpresa && <span className="text-gray-400">Buscando empresa...</span>}
          {!buscandoEmpresa && empresa && <span className="text-gray-800">{empresa.nome}</span>}
          {!buscandoEmpresa && erroEmpresa && <span className="text-red-500">{erroEmpresa}</span>}
          {!buscandoEmpresa && !empresa && !erroEmpresa && (
            <span className="text-gray-500">Informe o CNPJ para localizar a empresa</span>
          )}
        </p>

        <label className={labelClass}>Perfil</label>
        <select
          value={perfil}
          onChange={(e) => setPerfil(e.target.value as Perfil | '')}
          className={inputClass}
          required
        >
          <option value="">Selecione o perfil do usuário</option>
          <option value="admin" disabled={!perfilLiberado('admin')}>
            Administrador
          </option>
          <option value="atendente" disabled={!perfilLiberado('atendente')}>
            Atendente
          </option>
          <option value="cliente" disabled={!perfilLiberado('cliente')}>
            Cliente
          </option>
        </select>
        {empresa && (
          <p className="text-xs text-gray-500 mt-1">{mensagemPerfilNaoPermitido(empresa.cnpj)}</p>
        )}

        {error && <p className="text-red-500 text-sm mt-3">{error}</p>}

        <button
          type="submit"
          disabled={!podeCriar || creating}
          className="w-full bg-[#3f7a49] text-white p-2 rounded disabled:opacity-50 mt-5 hover:bg-[#356a3e]"
        >
          {creating ? 'Criando...' : confirmText}
        </button>

        <div className="flex justify-end gap-3 mt-4">
          <button
            type="button"
            onClick={cancelar}
            disabled={creating}
            className="rounded border px-4 py-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            {cancelText}
          </button>
        </div>
      </form>
    </div>
  );
}
