"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PiggyBank } from "lucide-react";

import PageHeader from "@/app/components/ui/PageHeader";
import SkeletonCard from "@/app/components/ui/Skeleton";
import CardMetaMes from "@/app/components/metas/CardMetaMes";
import CardSequencia from "@/app/components/metas/CardSequencia";
import AvisosMetas from "@/app/components/metas/AvisosMetas";
import ListaObjetivos from "@/app/components/metas/ListaObjetivos";
import GradeConquistas from "@/app/components/metas/GradeConquistas";
import ModalConquistasNovas from "@/app/components/metas/ModalConquistasNovas";
import { marcarConquistasVistas, obterMetas } from "@/app/services/metas.service";
import { mensagemDeErro } from "@/app/lib/erros";
import { ResumoMetas } from "@/app/types/metas";

function Page() {
  const [metas, setMetas] = useState<ResumoMetas | null>(null);
  const [erro, setErro] = useState("");
  const [comemorar, setComemorar] = useState(false);

  const carregar = useCallback(() => {
    obterMetas()
      .then((dados) => {
        setMetas(dados);
        setComemorar(dados.conquistas.some((c) => c.nova));
      })
      .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar suas metas.")));
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function fecharComemoracao() {
    setComemorar(false);
    // O destaque "Nova" continua na lista até a próxima visita.
    marcarConquistasVistas().catch(() => undefined);
  }

  const novas = metas?.conquistas.filter((c) => c.nova) ?? [];

  return (
    <div className="page-container animate-fade-in">
      <PageHeader
        eyebrow="Gamificação"
        title="Metas e conquistas"
        subtitle="Acompanhe a meta de economia do mês, mantenha a sequência e desbloqueie conquistas."
        actions={
          <Link href="/caixinhas" className="btn btn-ghost">
            <PiggyBank size={16} /> Caixinhas
          </Link>
        }
      />

      {erro && (
        <div className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-expense">{erro}</p>
          <button
            type="button"
            className="btn btn-ghost h-10"
            onClick={() => {
              setErro("");
              carregar();
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!metas && !erro && (
        <>
          <SkeletonCard altura={280} />
          <div className="grid gap-5 lg:grid-cols-2">
            <SkeletonCard altura={240} />
            <SkeletonCard altura={240} />
          </div>
          <SkeletonCard altura={420} />
        </>
      )}

      {metas && (
        <>
          <CardMetaMes mes={metas.mesAtual} metaPercentual={metas.metaPercentual} />

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-5">
              <CardSequencia sequencia={metas.sequencia} historico={metas.historico} mesAtual={metas.mesAtual} />
              <AvisosMetas alertas={metas.alertas} vazio="Tudo tranquilo por aqui. Nenhum aviso no momento." />
            </div>
            <div className="min-w-0">
              <ListaObjetivos objetivos={metas.objetivos} />
            </div>
          </div>

          <GradeConquistas conquistas={metas.conquistas} />
        </>
      )}

      {comemorar && novas.length > 0 && <ModalConquistasNovas novas={novas} onFechar={fecharComemoracao} />}
    </div>
  );
}

export default Page;
