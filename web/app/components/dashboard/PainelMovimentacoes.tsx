"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight, PieChart, Receipt } from "lucide-react";
import { formatarMoeda } from "@/app/lib/formatters";
import { formatarNomeCategoria, GastoCategoria, PontoMensal, rotuloDia } from "@/app/lib/financas";
import { Transacao } from "@/app/types/transacao";
import { ResumoMetas } from "@/app/types/metas";
import EmptyState from "@/app/components/ui/EmptyState";
import GraficoEconomia from "./GraficoEconomia";
import IconeCategoria from "@/app/components/categoria/IconeCategoria";

const ABAS = ["Transações", "Categorias", "Economia"] as const;
const CORES = ["--chart-2", "--chart-3", "--chart-4", "--chart-6", "--chart-5", "--chart-1"];

function Quadradinho({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]"
      style={{ background: `color-mix(in srgb, ${cor} 15%, transparent)`, color: cor }}
    >
      {children}
    </span>
  );
}

/** Movimentações, gastos por categoria e economia por mês em um só quadro. */
export default function PainelMovimentacoes({
  transacoes, gastos, serie, metas, hoje,
}: {
  transacoes: Transacao[];
  gastos: GastoCategoria[];
  serie: PontoMensal[];
  metas: ResumoMetas | null;
  hoje: string;
}) {
  const [aba, setAba] = useState(0);
  // A cor acompanha a categoria (pelo id), não a posição dela na lista.
  const ids = [...new Set([...gastos.map((g) => g.categoriaId), ...transacoes.map((t) => t.categoria?.id ?? null)])]
    .filter((id): id is number => id !== null)
    .sort((a, b) => a - b);
  const corDe = (id: number | null) => {
    const i = id === null ? -1 : ids.indexOf(id);
    return `var(${CORES[i] ?? "--chart-7"})`;
  };
  const total = gastos.reduce((t, g) => t + g.valor, 0);
  const maiorGasto = Math.max(...gastos.map((g) => g.valor), 1);
  return (
    <section className="card flex h-full flex-col p-6">
      <div className="flex items-start justify-between gap-3 border-b border-border">
        <div role="tablist" aria-label="Movimentações" className="flex gap-5 sm:gap-6">
          {ABAS.map((nome, i) => (
            <button
              key={nome} type="button" role="tab" aria-selected={aba === i} onClick={() => setAba(i)}
              className={`-mb-px border-b-[3px] pb-3 text-sm font-bold transition-colors ${
                aba === i ? "border-accent text-primary" : "border-transparent text-muted hover:text-primary"
              }`}
            >
              {nome}
            </button>
          ))}
        </div>
        <Link
          href={aba === 1 ? "/categorias" : aba === 2 ? "/metas" : "/transacoes"}
          className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-accent hover:underline sm:flex"
        >
          {aba === 2 ? "Ver metas" : "Ver todas"} <ChevronRight size={15} />
        </Link>
      </div>

      <div role="tabpanel" aria-label={ABAS[aba]} className="flex flex-1 flex-col pt-2">
        {aba === 0 && (transacoes.length === 0 ? (
          <EmptyState icon={<Receipt size={24} />} title="Nenhuma transação ainda" description="Registre sua primeira entrada ou despesa." />
        ) : (
          <div className="divide-y divide-border">
            {transacoes.map((t) => {
              const entrada = t.tipoTransacao === "ENTRADA";
              const categoria = t.categoria ? formatarNomeCategoria(t.categoria.nome) : entrada ? "Entrada" : "Sem categoria";
              return (
                <div key={t.id} className="py-1">
                  <Link href={`/transacoes?tipo=${t.tipoTransacao}`} className="-mx-2 flex items-center gap-3 rounded-[12px] px-2 py-2 transition-colors hover:bg-surface-hover">
                  <Quadradinho cor={entrada ? "var(--income)" : corDe(t.categoria?.id ?? null)}>
                    {entrada ? <ArrowUpRight size={18} /> : <IconeCategoria categoriaId={t.categoria?.id} size={18} />}
                  </Quadradinho>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-foreground">{t.descricao?.trim() || categoria}</span>
                    <span className="block truncate text-xs text-muted">{categoria}, {rotuloDia(t.data.slice(0, 10), hoje).toLowerCase()}</span>
                  </span>
                  <span className={`num shrink-0 text-sm font-bold ${entrada ? "text-income" : "text-foreground"}`}>
                    {entrada ? "+ " : "− "}{formatarMoeda(t.valor)}
                  </span>
                  </Link>
                </div>
              );
            })}
          </div>
        ))}

        {aba === 1 && (total === 0 ? (
          <EmptyState icon={<PieChart size={24} />} title="Nenhum gasto neste mês" />
        ) : (
          <ul className="flex flex-col gap-4 pt-3">
            {gastos.slice(0, 6).map((g) => {
              const uso = g.limite ? g.valor / g.limite : null;
              return (
                <li key={g.categoriaId ?? "sem"} className="flex items-center gap-3">
                  <Quadradinho cor={corDe(g.categoriaId)}><IconeCategoria categoriaId={g.categoriaId} size={18} /></Quadradinho>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-sm font-bold text-foreground">
                      <span className="truncate">{g.nome}</span><span className="num shrink-0">{formatarMoeda(g.valor)}</span>
                    </div>
                    <div className="progress mt-1"><span style={{ width: `${(g.valor / maiorGasto) * 100}%`, background: corDe(g.categoriaId) }} /></div>
                    <p className="num mt-1 flex justify-between text-xs text-muted">
                      <span>{Math.round((g.valor / total) * 100)}% dos gastos</span>
                      {uso !== null && <span className={uso >= 1 ? "font-bold text-expense" : uso >= 0.8 ? "font-bold text-warning" : ""}>{Math.round(uso * 100)}% do limite</span>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        ))}

        {aba === 2 && <GraficoEconomia serie={serie} metas={metas} />}
      </div>
    </section>
  );
}
