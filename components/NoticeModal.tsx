'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { MdClose } from 'react-icons/md';

type Aviso = {
  id: number;
  titulo: string;
  imagem: string;
};

// Avisos já exibidos nesta sessão do navegador (para não reaparecer a cada página)
const STORAGE_KEY = 'avisos-exibidos';

function lerExibidos(): number[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function marcarExibido(id: number) {
  const exibidos = lerExibidos();
  if (!exibidos.includes(id)) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...exibidos, id]));
  }
}

export function NoticeModal() {
  const { status } = useSession();

  const [fila, setFila] = useState<Aviso[]>([]);
  const [naoExibirNovamente, setNaoExibirNovamente] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') return;

    let cancelado = false;

    fetch('/api/avisos/ativos')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((json) => {
        if (cancelado) return;
        const exibidos = lerExibidos();
        setFila((json.data ?? []).filter((a: Aviso) => !exibidos.includes(a.id)));
      })
      .catch(() => undefined);

    return () => {
      cancelado = true;
    };
  }, [status]);

  const atual = fila[0];

  const fechar = useCallback(() => {
    if (!atual) return;

    marcarExibido(atual.id);

    if (naoExibirNovamente) {
      fetch(`/api/avisos/${atual.id}/dispensar`, { method: 'POST' }).catch(() => undefined);
    }

    setNaoExibirNovamente(false);
    setFila((prev) => prev.slice(1));
  }, [atual, naoExibirNovamente]);

  useEffect(() => {
    if (!atual) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [atual, fechar]);

  if (!atual) return null;

  const restantes = fila.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] overflow-y-auto"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
      onClick={fechar}
      role="dialog"
      aria-modal="true"
      aria-label={atual.titulo}
    >
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        {/* Tamanhos em style (não em classes) para garantir que caibam na tela */}
        <div
          className="flex flex-col overflow-hidden rounded-lg bg-white shadow-xl"
          style={{ maxWidth: 'min(95vw, 520px)', maxHeight: '94vh' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2">
            <span className="truncate text-sm font-semibold text-gray-700">{atual.titulo}</span>
            <button
              onClick={fechar}
              className="shrink-0 rounded p-1 text-gray-500 hover:bg-gray-100"
              title="Fechar"
              aria-label="Fechar aviso"
            >
              <MdClose size={22} />
            </button>
          </div>

          {/* A imagem se ajusta à altura disponível (retrato 900x1600 incluso); scroll como garantia */}
          <div className="min-h-0 flex-1 overflow-auto bg-gray-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={atual.imagem}
              alt={atual.titulo}
              style={{
                display: 'block',
                margin: '0 auto',
                width: 'auto',
                height: 'auto',
                maxWidth: '100%',
                maxHeight: 'calc(94vh - 7.5rem)',
                objectFit: 'contain',
              }}
            />
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t px-4 py-3">
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={naoExibirNovamente}
                onChange={(e) => setNaoExibirNovamente(e.target.checked)}
                className="h-4 w-4 accent-[#3f7a49]"
              />
              Não visualizar novamente
            </label>

            <button
              onClick={fechar}
              className="shrink-0 rounded bg-[#3f7a49] px-4 py-1.5 text-sm text-white hover:bg-[#356a3e]"
            >
              {restantes > 0 ? `Próximo (${restantes})` : 'Fechar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
