'use client';

import { useEffect } from 'react';
import { signOut } from 'next-auth/react';

// Quando qualquer chamada à API responde 401 (sessão expirada, usuário inativado
// ou removido), encerra a sessão e leva o usuário para a tela de login.
let instalado = false;
let saindo = false;

export function SessaoGuard() {
  useEffect(() => {
    if (instalado) return;
    instalado = true;

    const fetchOriginal = window.fetch.bind(window);

    window.fetch = async (input, init) => {
      const res = await fetchOriginal(input, init);

      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const caminho = new URL(url, window.location.origin);
      const ehApiPropria =
        caminho.origin === window.location.origin &&
        caminho.pathname.startsWith('/api/') &&
        !caminho.pathname.startsWith('/api/auth/');

      if (res.status === 401 && ehApiPropria && !saindo) {
        saindo = true;
        signOut({ callbackUrl: '/login' });
      }

      return res;
    };
  }, []);

  return null;
}
