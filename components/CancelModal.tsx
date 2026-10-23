'use client';

import { useEffect, useState } from 'react';

const MOTIVOS = [
  'Duplicado',
  'Não autorizado',
  'Solicitação já resolvida',
  'Teste interno'
];
const OUTRO = '__outro__';

type Props = {
  open: boolean;
  title: string;
  loading?: boolean;
  onConfirm: (motivo: string) => void;
  onCancel: () => void;
};

export function CancelModal({ open, title, loading, onConfirm, onCancel }: Props) {
  const [opcao, setOpcao] = useState('');
  const [texto, setTexto] = useState('');

  useEffect(() => {
    if (!open) {
      setOpcao('');
      setTexto('');
    }
  }, [open]);

  if (!open) return null;

  const motivo = opcao === OUTRO ? texto.trim() : opcao;
  const valido = motivo.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold text-gray-800 mb-2">{title}</h2>

        <div>
          <label className="block text-sm text-gray-500 mb-1">
            Motivo <span className="text-red-500">*</span>
          </label>
          <select
            value={opcao}
            onChange={(e) => setOpcao(e.target.value)}
            className="w-full border rounded p-2 text-sm text-gray-600 mb-2"
          >
            <option value="">Selecione</option>
            {MOTIVOS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
            <option value={OUTRO}>Outro</option>
          </select>
        </div>

        {opcao === OUTRO && (
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={255}
            placeholder="Descreva o motivo..."
            className="w-full border rounded p-2 text-sm text-gray-600"
          />
        )}

        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 border rounded text-gray-600"
          >
            Voltar
          </button>
          <button
            onClick={() => onConfirm(motivo)}
            disabled={!valido || loading}
            className={`px-4 py-2 rounded text-white ${
              !valido || loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-red-600'
            }`}
          >
            {loading ? 'Cancelando...' : 'Cancelar chamado'}
          </button>
        </div>
      </div>
    </div>
  );
}