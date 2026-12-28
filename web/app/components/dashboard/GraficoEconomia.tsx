"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { formatarMoeda } from "@/app/lib/formatters";
import { nomeDoMes, PontoMensal } from "@/app/lib/financas";
import { ResumoMetas } from "@/app/types/metas";

const ALTURA = 170;
const LISTRAS = "repeating-linear-gradient(135deg, var(--accent) 0 4px, color-mix(in srgb, var(--accent) 45%, var(--surface)) 4px 8px)";
const FRACO = "color-mix(in srgb, var(--accent) 38%, var(--surface))";
const moedaCheia = (v: number) => (v < 0 ? "− " : "") + "R$ " + Math.abs(Math.round(v)).toLocaleString("pt-BR");

/** Quanto sobrou por mês comparado com a meta, com o detalhe do mês escolhido. */
export default function GraficoEconomia({ serie, metas }: { serie: PontoMensal[]; metas: ResumoMetas | null }) {
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const meses = serie.map((p, i) => {
    const atual = i === serie.length - 1;
    const meta = (atual ? metas?.mesAtual.metaValor : metas?.historico.find((h) => h.competencia === p.chave)?.metaValor) || null;
    const vazio = p.entradas === 0 && p.saidas === 0;
    return { ...p, atual, meta, vazio, bateu: !atual && p.entradas > 0 && meta !== null && p.economia >= meta };
  });
  const fechados = meses.filter((m) => !m.atual && !m.vazio);
  const comMeta = fechados.filter((m) => m.meta !== null);
  const melhor = fechados.reduce<(typeof meses)[number] | null>((a, m) => (!a || m.economia > a.economia ? m : a), null);
  const media = fechados.length ? fechados.reduce((t, m) => t + m.economia, 0) / fechados.length : null;

  const topo = Math.max(...meses.flatMap((m) => [m.economia, m.meta ?? 0]), 1);
  const fundo = Math.min(...meses.map((m) => m.economia), 0);
  const y = (v: number) => ((topo - v) / (topo - fundo)) * ALTURA;
  const m = meses.find((x) => x.chave === escolhido) ?? meses[meses.length - 1];
  const taxa = m.entradas > 0 ? Math.round((m.economia / m.entradas) * 100) : null;
  const diferenca = m.meta === null ? null : m.economia - m.meta;
  const temMeta = meses.some((x) => x.meta !== null);

  return (
    <div className="flex flex-1 flex-col gap-4 pt-3">
      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Média por mês", media === null ? "–" : moedaCheia(media), "meses fechados"],
          ["Melhor mês", melhor ? moedaCheia(melhor.economia) : "–", melhor ? nomeDoMes(melhor.chave).toLowerCase() : "sem meses fechados"],
          ["Meta batida", comMeta.length ? `${comMeta.filter((x) => x.bateu).length} de ${comMeta.length}` : "–", "meses fechados"],
        ].map(([rotulo, valor, nota]) => (
          <div key={rotulo} className="min-w-0">
            <dt className="text-xs text-muted">{rotulo}</dt>
            <dd className="num text-base font-extrabold text-primary sm:text-lg">{valor}</dd>
            <dd className="text-xs text-muted">{nota}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-accent" /> Bateu a meta</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: FRACO }} /> Abaixo da meta</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: LISTRAS }} /> Mês em andamento</span>
        {temMeta && <span className="flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed border-primary" /> Meta do mês</span>}
      </div>

      <div className="grid" style={{ gridTemplateColumns: `repeat(${meses.length}, minmax(0, 1fr))` }}>
        {meses.map((x) => {
          const ativo = x.chave === m.chave;
          return (
            <button
              key={x.chave} type="button" aria-pressed={ativo}
              aria-label={`${nomeDoMes(x.chave)}: sobrou ${formatarMoeda(x.economia)}${x.bateu ? ", meta batida" : ""}`}
              onClick={() => setEscolhido(x.chave)} onMouseEnter={() => setEscolhido(x.chave)} onFocus={() => setEscolhido(x.chave)}
              className={`rounded-[12px] pb-2 pt-7 transition-colors ${ativo ? "bg-surface-dim/60" : ""}`}
            >
              <span className="relative block" style={{ height: ALTURA }}>
                <span
                  className={`absolute left-1/2 w-8 -translate-x-1/2 sm:w-10 ${x.economia >= 0 ? "rounded-t-[5px]" : "rounded-b-[5px]"}`}
                  style={{
                    top: y(Math.max(x.economia, 0)),
                    height: Math.abs(y(x.economia) - y(0)),
                    background: x.economia < 0 ? "var(--expense)" : x.atual ? LISTRAS : x.meta === null ? "var(--muted-light)" : x.bateu ? "var(--accent)" : FRACO,
                  }}
                />
                <span className="absolute inset-x-0 border-t border-border" style={{ top: y(0) }} />
                {x.meta !== null && <span className="absolute inset-x-0 border-t-2 border-dashed border-primary/60" style={{ top: y(x.meta) - 1 }} />}
                {!x.vazio && (
                  <span
                    className={`num absolute left-1/2 flex -translate-x-1/2 -translate-y-full items-center gap-0.5 whitespace-nowrap rounded bg-surface px-1 text-[11px] font-bold leading-4 sm:text-xs ${x.economia < 0 ? "text-expense" : "text-foreground"}`}
                    // Se o valor cairia em cima da linha da meta, ele sobe para acima dela.
                    style={{ top: (() => { const t = y(Math.max(x.economia, 0)) - 4; const l = x.meta === null ? null : y(x.meta); return l !== null && l < t + 2 && l > t - 20 ? l - 4 : t; })() }}
                  >
                    {x.bateu && <Check size={13} strokeWidth={3.5} className="text-accent" aria-hidden="true" />}
                    {Math.round(x.economia).toLocaleString("pt-BR")}
                  </span>
                )}
              </span>
              <span className={`mt-2 block text-xs ${ativo ? "font-bold text-primary" : "text-muted"}`}>{x.rotulo}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-auto border-t border-border pt-4" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm font-bold text-primary">{nomeDoMes(m.chave)}{m.atual ? ", até agora" : ""}</p>
          {/* No mês aberto a meta é o que já foi para a caixinha, como no card "Meta do mês". */}
          {m.atual && metas && m.meta !== null && (
            <p className="num text-xs font-bold text-muted">{formatarMoeda(metas.mesAtual.guardado)} de {formatarMoeda(m.meta)} já guardados</p>
          )}
          {!m.atual && diferenca !== null && !m.vazio && (
            <p className={`num text-xs font-bold ${diferenca >= 0 ? "text-accent" : "text-warning"}`}>
              {diferenca >= 0 ? `${formatarMoeda(diferenca)} acima da meta` : `Faltaram ${formatarMoeda(-diferenca)} para a meta`}
            </p>
          )}
        </div>
        <dl className="num mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-4">
          {[["Entrou", formatarMoeda(m.entradas)], ["Saiu", formatarMoeda(m.saidas)], ["Sobrou", formatarMoeda(m.economia)], ["Parte da renda", taxa === null ? "–" : `${taxa}%`]].map(([r, v]) => (
            <div key={r}><dt className="text-xs text-muted">{r}</dt><dd className="font-bold text-foreground">{v}</dd></div>
          ))}
        </dl>
      </div>
    </div>
  );
}
