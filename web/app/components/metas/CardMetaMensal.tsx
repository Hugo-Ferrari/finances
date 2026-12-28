"use client";

import { useState } from "react";
import Link from "next/link";
import { formatarMoeda } from "@/app/lib/formatters";
import { nomeDoMes } from "@/app/lib/financas";
import { ResumoMetas } from "@/app/types/metas";
import { ResumoCaixinha } from "@/app/types/caixinha";
import { ModalMovimento } from "@/app/components/caixinha/Modais";

/** Meta do mês com atalho para guardar o que falta em uma caixinha. */
export default function CardMetaMensal({
  metas,
  caixinhas,
  saldoApertado = false,
  onAtualizar,
}: {
  metas: ResumoMetas;
  caixinhas: ResumoCaixinha[];
  /** As contas até o salário já passam do saldo: não é hora de guardar mais. */
  saldoApertado?: boolean;
  onAtualizar: () => void;
}) {
  const [guardando, setGuardando] = useState(false);
  const { mesAtual: m } = metas;
  const semRenda = m.metaValor <= 0;
  const falta = Math.max(0, Math.round((m.metaValor - m.guardado) * 100) / 100);
  const pct = semRenda ? 0 : Math.round(m.progresso * 100);

  const texto = semRenda
    ? "A meta é calculada pela sua renda. Registre uma entrada ou cadastre seu salário."
    : falta === 0
      ? "Valor da meta guardado. Segure os gastos até o mês fechar para contar na sequência."
      : saldoApertado
        ? "As contas e a meta passam do seu saldo. Priorize as contas antes de guardar mais."
        : "O que falta já está separado do que você pode gastar.";

  return (
    <section className="card flex flex-1 flex-col p-6">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-primary">Meta de {nomeDoMes(m.competencia).toLowerCase()}</h2>
        <span className="num text-xs text-muted">{pct}%</span>
      </div>
      <p className="num mt-2 text-2xl font-extrabold tracking-tight text-primary">
        {formatarMoeda(m.guardado)} <span className="text-sm font-semibold text-muted">de {formatarMoeda(m.metaValor)}</span>
      </p>
      <div className="progress mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(pct, 100)} aria-label="Meta do mês">
        <span className="bg-accent" style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <p className="mb-4 mt-3 text-sm text-muted">{texto}</p>
      {semRenda ? (
        <Link href="/planejamento" className="btn btn-ghost mt-auto w-full">Cadastrar salário</Link>
      ) : falta > 0 && (caixinhas.length > 0 ? (
        <button type="button" className={`btn mt-auto w-full ${saldoApertado ? "btn-ghost" : "btn-primary"}`} onClick={() => setGuardando(true)}>
          Guardar {formatarMoeda(falta)} agora
        </button>
      ) : (
        <Link href="/caixinhas/nova" className="btn btn-primary mt-auto w-full">Criar uma caixinha</Link>
      ))}
      {guardando && (
        <ModalMovimento
          caixinha={caixinhas[0]}
          opcoes={caixinhas}
          tipo="DEPOSITO"
          valorInicial={falta.toFixed(2).replace(".", ",")}
          onFechar={() => setGuardando(false)}
          onSalvo={() => {
            setGuardando(false);
            onAtualizar();
          }}
        />
      )}
    </section>
  );
}
