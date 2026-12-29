import api from "./api";

export type EstadoPush =
  | "ativo"
  | "inativo"
  | "bloqueado"
  /** iPhone: só funciona com o app na Tela de Início. */
  | "instalar"
  | "sem-suporte"
  | "sem-servidor";

const TEMPO_PARA_CANCELAR_MS = 4_000;

function suportado() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

const ehIphone = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const inscricaoAtual = async () => {
  const registro = await navigator.serviceWorker.getRegistration();
  return (await registro?.pushManager.getSubscription()) ?? null;
};

const cadastrar = (inscricao: PushSubscription) => {
  const { endpoint, keys } = inscricao.toJSON();
  return api.post("/notificacao/inscricao", { endpoint, keys });
};

/** Manda uma notificação de teste. False quando nenhum aparelho recebeu. */
export async function testarPush(): Promise<boolean> {
  const { data } = await api.post<{ enviadas: number }>("/notificacao/teste");
  return data.enviadas > 0;
}

export async function estadoPush(): Promise<EstadoPush> {
  if (!suportado()) return ehIphone() ? "instalar" : "sem-suporte";
  if (Notification.permission === "denied") return "bloqueado";
  const atual = await inscricaoAtual();
  if (atual) {
    // Garante que o servidor ainda conhece este aparelho.
    await cadastrar(atual).catch(() => undefined);
    return "ativo";
  }
  const { data } = await api.get<{ chave: string | null }>("/notificacao/chave");
  if (!data.chave) return "sem-servidor";
  // Sem service worker (ex.: desenvolvimento) não há como receber.
  return (await navigator.serviceWorker.getRegistration()) ? "inativo" : "sem-suporte";
}

function bytesDaChave(chave: string) {
  const base64 = chave.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export async function ativarPush(): Promise<EstadoPush> {
  // O pedido de permissão vem primeiro: o iPhone só aceita logo após o toque.
  if ((await Notification.requestPermission()) !== "granted") {
    return Notification.permission === "denied" ? "bloqueado" : "inativo";
  }
  const { data } = await api.get<{ chave: string | null }>("/notificacao/chave");
  if (!data.chave) return "sem-servidor";
  const registro = await navigator.serviceWorker.ready;
  const inscricao = await registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytesDaChave(data.chave),
  });
  try {
    await cadastrar(inscricao);
  } catch (erro) {
    await inscricao.unsubscribe();
    throw erro;
  }
  return "ativo";
}

/** Desliga neste aparelho. Também roda ao sair: a próxima pessoa não vê os avisos. */
export async function desativarPush(): Promise<void> {
  if (!suportado()) return;
  const inscricao = await inscricaoAtual();
  if (!inscricao) return;
  await inscricao.unsubscribe();
  // Se isto falhar, o servidor remove sozinho no próximo envio recusado.
  await api
    .post("/notificacao/inscricao/cancelar", { endpoint: inscricao.endpoint }, { timeout: TEMPO_PARA_CANCELAR_MS })
    .catch(() => undefined);
}
