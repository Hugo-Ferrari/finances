/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";

import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";

import { NetworkOnly, Serwist } from "serwist";

declare global {
  interface ServiceWorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,

  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,

  fallbacks: {
    entries: [
      {
        url: "/login",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },

  runtimeCaching: [
    // Dados da API nunca vêm do cache: evita mostrar saldo/usuário antigos
    // (ou de outra pessoa no mesmo aparelho) quando o servidor demora.
    {
      matcher: ({ sameOrigin, url: { pathname } }) =>
        sameOrigin && pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();

self.addEventListener("push", (event) => {
  let aviso = { titulo: "FinLogic", texto: "Você tem um aviso novo.", href: "/avisos" };
  try {
    aviso = { ...aviso, ...event.data?.json() };
  } catch {
    // Mensagem fora do formato: mostra o texto padrão.
  }
  event.waitUntil(
    self.registration.showNotification(aviso.titulo, {
      body: aviso.texto,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192-maskable.png",
      tag: "finlogic-avisos",
      data: { href: aviso.href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = String(event.notification.data?.href ?? "/avisos");
  const destino = new URL(href, self.location.origin);
  // Só abre páginas do próprio FinLogic.
  const url = destino.origin === self.location.origin ? destino.href : `${self.location.origin}/avisos`;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (janelas) => {
      const aberta = janelas[0];
      if (!aberta) return self.clients.openWindow(url);
      await aberta.focus();
      return aberta.navigate(url);
    }),
  );
});
