"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BellOff, CalendarClock, ChevronRight, FileBarChart, Gauge, LucideIcon } from "lucide-react";
import EmptyState from "@/app/components/ui/EmptyState";
import PageHeader from "@/app/components/ui/PageHeader";
import SkeletonCard from "@/app/components/ui/Skeleton";
import { listarAvisos, marcarAvisosLidos } from "@/app/services/resumo.service";
import { useAvisosStore } from "@/app/store/avisos.store";
import { Aviso } from "@/app/types/resumo";

const ICONES: Record<Aviso["tipo"], { Icone: LucideIcon; cor: string }> = {
  conta: { Icone: CalendarClock, cor: "bg-expense-light text-expense" },
  limite: { Icone: Gauge, cor: "bg-warning-light text-warning" },
  resumo: { Icone: FileBarChart, cor: "bg-accent-light text-accent" },
};

export default function Page() {
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [erro, setErro] = useState(false);
  const definirNaoLidos = useAvisosStore((s) => s.definir);

  const carregar = useCallback(() => {
    listarAvisos()
      .then((lista) => {
        setAvisos(lista);
        setErro(false);
        if (lista.some((a) => !a.lida)) {
          marcarAvisosLidos()
            .then(() => definirNaoLidos(0))
            .catch(() => undefined);
        }
      })
      .catch(() => setErro(true));
  }, [definirNaoLidos]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <div className="page-container max-w-3xl animate-fade-in">
      <PageHeader
        eyebrow="Avisos"
        title="Avisos"
        subtitle="Contas vencendo, limites perto do fim e o resumo do mês."
        actions={
          <Link href="/configuracoes" className="btn btn-ghost">
            Receber no aparelho
          </Link>
        }
      />
      {erro ? (
        <div className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">Não foi possível carregar os avisos.</p>
          <button type="button" className="btn btn-ghost h-10" onClick={carregar}>Tentar novamente</button>
        </div>
      ) : !avisos ? (
        <SkeletonCard altura={240} />
      ) : avisos.length === 0 ? (
        <div className="card">
          <EmptyState icon={<BellOff size={24} />} title="Tudo em dia" description="Nenhuma conta vencendo e nenhum limite perto do fim." />
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {avisos.map((a) => {
            const { Icone, cor } = ICONES[a.tipo];
            return (
              <li key={a.chave}>
                <Link href={a.href} className="card flex items-center gap-4 p-4 sm:p-5">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${cor}`}>
                    <Icone size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                      {a.titulo}
                      {!a.lida && <span className="badge bg-accent text-white">Novo</span>}
                    </span>
                    <span className="mt-0.5 block text-sm text-muted">{a.texto}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-muted-light" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
