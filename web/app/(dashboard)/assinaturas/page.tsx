"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Repeat, RotateCcw, X } from "lucide-react";
import EmptyState from "@/app/components/ui/EmptyState";
import PageHeader from "@/app/components/ui/PageHeader";
import SkeletonCard from "@/app/components/ui/Skeleton";
import { mensagemDeErro } from "@/app/lib/erros";
import { formatarData, formatarMoeda } from "@/app/lib/formatters";
import { decidirAssinatura, obterAssinaturas } from "@/app/services/resumo.service";
import { Assinatura, ResumoAssinaturas, StatusAssinatura } from "@/app/types/resumo";

function Previsao({ dados }: { dados: ResumoAssinaturas }) {
  const p = dados.previsao;
  if (!p) {
    return (
      <section className="card p-6">
        <h2 className="text-base font-bold text-primary">Se continuar assim</h2>
        <p className="mt-2 text-sm text-muted">
          A previsão do ano aparece depois do seu primeiro mês completo de registros.
        </p>
      </section>
    );
  }
  const base = p.mesesUsadosNaMedia === 1 ? "do último mês completo" : `dos últimos ${p.mesesUsadosNaMedia} meses completos`;
  const numeros = [
    { rotulo: `Já gastou em ${p.ano}`, valor: p.gastoAteAgora },
    { rotulo: "Média por mês", valor: p.mediaMensal },
    { rotulo: "Nos próximos 12 meses", valor: p.proximos12Meses },
  ];
  return (
    <section className="hero-card p-6 sm:p-8" aria-label="Previsão do ano">
      <div className="relative z-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
          Se continuar assim, até o fim de {p.ano} você terá gastado
        </p>
        <p className="num mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{formatarMoeda(p.totalPrevisto)}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {numeros.map(({ rotulo, valor }) => (
            <div key={rotulo} className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-xs font-medium text-white/60">{rotulo}</p>
              <p className="num mt-1 text-lg font-bold">{formatarMoeda(valor)}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-white/75">
          Estimativa pela média {base}.
          {dados.totalAnual > 0 &&
            ` Suas assinaturas confirmadas somam ${formatarMoeda(dados.totalMensal)} por mês. Cancelando todas, você economizaria ${formatarMoeda(dados.totalAnual)} em 12 meses${dados.economiaAteDezembro > 0 ? ` (${formatarMoeda(dados.economiaAteDezembro)} ainda neste ano)` : ""}.`}
        </p>
      </div>
    </section>
  );
}

function Linha({ a, ocupada, onDecidir }: { a: Assinatura; ocupada: boolean; onDecidir: (s: StatusAssinatura) => void }) {
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground [overflow-wrap:anywhere]">{a.nome}</p>
        <p className="mt-0.5 text-xs text-muted">
          {a.meses} meses seguidos, última em {formatarData(a.ultimaCobranca)}
          {a.aumento > 0 && <span className="font-semibold text-warning"> · subiu {formatarMoeda(a.aumento)}</span>}
        </p>
      </div>
      <div className="sm:text-right">
        <p className="num font-bold text-foreground">{formatarMoeda(a.valorMensal)} por mês</p>
        <p className="num text-xs text-muted">{formatarMoeda(a.valorAnual)} por ano</p>
      </div>
      <div className="flex gap-2">
        {a.status === "PENDENTE" ? (
          <>
            <button type="button" disabled={ocupada} onClick={() => onDecidir("CONFIRMADA")} className="btn btn-primary h-9 px-3">
              <Check size={15} /> É assinatura
            </button>
            <button type="button" disabled={ocupada} onClick={() => onDecidir("IGNORADA")} className="btn btn-ghost h-9 px-3">
              <X size={15} /> Não é
            </button>
          </>
        ) : (
          <button type="button" disabled={ocupada} onClick={() => onDecidir("PENDENTE")} className="btn btn-ghost h-9 px-3">
            <RotateCcw size={14} /> Desfazer
          </button>
        )}
      </div>
    </li>
  );
}

const GRUPOS: { status: StatusAssinatura; titulo: string; texto: string }[] = [
  { status: "PENDENTE", titulo: "Isto é uma assinatura?", texto: "Cobranças com nome e valor parecidos, todo mês." },
  { status: "CONFIRMADA", titulo: "Suas assinaturas", texto: "O que você paga todo mês." },
  { status: "IGNORADA", titulo: "Não são assinaturas", texto: "Ficam fora das contas." },
];

export default function Page() {
  const [dados, setDados] = useState<ResumoAssinaturas | null>(null);
  const [erro, setErro] = useState("");
  const [ocupada, setOcupada] = useState("");

  const carregar = useCallback(
    () =>
      obterAssinaturas()
        .then((d) => {
          setDados(d);
          setErro("");
        })
        .catch((e) => setErro(mensagemDeErro(e, "Não foi possível carregar as assinaturas."))),
    [],
  );
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function decidir(chave: string, status: StatusAssinatura) {
    setOcupada(chave);
    try {
      await decidirAssinatura(chave, status);
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e, "Não foi possível salvar. Tente novamente."));
    } finally {
      setOcupada("");
    }
  }

  return (
    <div className="page-container animate-fade-in">
      <PageHeader
        eyebrow="Assinaturas"
        title="Assinaturas e previsão"
        subtitle="O que se repete todo mês e quanto você vai gastar até o fim do ano."
      />
      {erro && (
        <div role="alert" className="card flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-expense">{erro}</p>
          <button type="button" className="btn btn-ghost h-10" onClick={carregar}>Tentar novamente</button>
        </div>
      )}
      {!dados ? (
        !erro && <SkeletonCard altura={360} />
      ) : (
        <>
          <Previsao dados={dados} />
          {dados.assinaturas.length === 0 && (
            <div className="card">
              <EmptyState
                icon={<Repeat size={24} />}
                title="Nenhuma cobrança repetida encontrada"
                description="Procuramos o mesmo nome e valor parecido por 3 meses seguidos."
              />
            </div>
          )}
          {GRUPOS.map(({ status, titulo, texto }) => {
            const lista = dados.assinaturas.filter((a) => a.status === status);
            if (!lista.length) return null;
            return (
              <section key={status} className="card p-5 sm:p-6">
                <h2 className="text-base font-bold text-primary">{titulo}</h2>
                <p className="mt-0.5 text-sm text-muted">{texto}</p>
                <ul className="mt-2 divide-y divide-border">
                  {lista.map((a) => (
                    <Linha key={a.chave} a={a} ocupada={ocupada === a.chave} onDecidir={(s) => decidir(a.chave, s)} />
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
