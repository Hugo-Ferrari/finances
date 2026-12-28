"use client";

import { useEffect, useState } from "react";
import { ativarPush, desativarPush, estadoPush, EstadoPush } from "@/app/services/push.service";

const EXPLICACAO: Record<EstadoPush, string> = {
  ativo: "Um aviso por dia, só quando houver conta vencendo, limite estourando ou resumo do mês",
  inativo: "Receber no aparelho: contas vencendo, limites e resumo do mês",
  bloqueado: "Bloqueadas no navegador. Libere nas permissões do site para ativar",
  instalar: "No iPhone, adicione o FinLogic à Tela de Início e abra por lá para ativar",
  "sem-suporte": "Este navegador não recebe notificações. Os avisos continuam no sino do topo",
  "sem-servidor": "Ainda não disponíveis. Os avisos continuam no sino do topo",
};

export default function AtivarNotificacoes() {
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    estadoPush()
      .then(setEstado)
      .catch(() => setEstado("sem-servidor"));
  }, []);

  const ativo = estado === "ativo";
  const podeTrocar = ativo || estado === "inativo";

  async function trocar() {
    setOcupado(true);
    setErro(false);
    try {
      if (ativo) {
        await desativarPush();
        setEstado("inativo");
      } else {
        setEstado(await ativarPush());
      }
    } catch {
      setErro(true);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={ativo}
      disabled={!podeTrocar || ocupado}
      onClick={trocar}
      className="flex items-center justify-between gap-4 rounded-xl border border-border p-4 text-left transition enabled:hover:border-accent disabled:cursor-not-allowed"
    >
      <span>
        <strong className="block text-sm text-foreground">Notificações neste aparelho</strong>
        <span className={`mt-1 block text-xs leading-5 ${erro ? "text-expense" : "text-muted"}`}>
          {erro ? "Não foi possível alterar. Tente novamente." : estado ? EXPLICACAO[estado] : "Verificando..."}
        </span>
      </span>
      <span
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition ${ativo ? "justify-end bg-primary" : "justify-start bg-surface-dim"} ${podeTrocar ? "" : "opacity-50"}`}
      >
        <span className="h-4 w-4 rounded-full bg-white" />
      </span>
    </button>
  );
}
