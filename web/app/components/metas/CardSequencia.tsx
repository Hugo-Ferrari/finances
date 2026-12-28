import { Check, Flame, Minus, Trophy, X } from "lucide-react";
import { nomeDoMes } from "@/app/lib/financas";
import { formatarMoeda } from "@/app/lib/formatters";
import { MesAtual, MesFechado, Sequencia } from "@/app/types/metas";

interface CardSequenciaProps {
  sequencia: Sequencia;
  historico: MesFechado[];
  mesAtual: MesAtual;
}

function mensagem(s: Sequencia, mesAtual: MesAtual): string {
  const proximo = s.atual + 1;
  if (s.mesAtualNoRitmo)
    return `Mantenha o ritmo: fechando ${nomeDoMes(mesAtual.competencia).toLowerCase()} na meta, a sequência vai para ${proximo} ${proximo === 1 ? "mês" : "meses"}.`;
  if (s.atual > 0) return "Bata a meta deste mês para não perder a sequência.";
  return "Bata a meta este mês para começar uma sequência.";
}

function dica(m: MesFechado): string {
  const nome = `${nomeDoMes(m.competencia)}/${m.competencia.slice(2, 4)}`;
  if (m.bateu === null) return `${nome}: sem movimentação`;
  const taxa = m.taxa === null ? "" : ` (${Math.round(m.taxa * 100)}% da renda)`;
  return `${nome}: ${m.bateu ? "meta batida" : "meta não batida"} · guardou ${formatarMoeda(m.economia)}${taxa}`;
}

/** Quantos meses seguidos a pessoa bateu a meta, com o histórico do último ano. */
export default function CardSequencia({ sequencia, historico, mesAtual }: CardSequenciaProps) {
  const ativa = sequencia.atual > 0;
  return (
    <section className="card flex flex-col p-5 sm:p-6" aria-label="Sequência de metas batidas">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${ativa ? "bg-orange-500/15 text-orange-500" : "bg-surface-dim text-muted-light"}`}
          >
            <Flame size={24} className={ativa ? "fill-orange-400/40" : ""} />
          </span>
          <div>
            <p className="text-sm font-semibold text-muted">Sequência</p>
            <p className="num text-2xl font-extrabold tracking-tight text-foreground">
              {sequencia.atual} {sequencia.atual === 1 ? "mês" : "meses"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-surface-hover px-3 py-2 text-xs text-muted">
          <Trophy size={14} className="text-warning" />
          Recorde: <strong className="num text-foreground">{sequencia.melhor}</strong>
        </div>
      </div>

      <p className="mt-4 text-sm leading-5 text-muted">{mensagem(sequencia, mesAtual)}</p>

      <div className="-mx-1 mt-5 overflow-x-auto px-1 pb-1">
        <ol className="flex min-w-max gap-1.5 sm:gap-2" aria-label="Últimos meses">
          {historico.map((m) => (
            <li key={m.competencia} className="flex w-8 flex-col items-center gap-1.5" title={dica(m)}>
              <span
                className={[
                  "flex h-8 w-8 items-center justify-center rounded-full",
                  m.bateu === true
                    ? "bg-accent text-white"
                    : m.bateu === false
                      ? "bg-expense-light text-expense"
                      : "border border-dashed border-border text-muted-light",
                ].join(" ")}
              >
                {m.bateu === true ? <Check size={15} strokeWidth={3} /> : m.bateu === false ? <X size={14} strokeWidth={3} /> : <Minus size={14} />}
                <span className="sr-only">{dica(m)}</span>
              </span>
              <span className="text-[10px] font-semibold uppercase text-muted-light">{nomeDoMes(m.competencia, "short").slice(0, 3)}</span>
            </li>
          ))}
          <li className="flex w-8 flex-col items-center gap-1.5" title="Mês atual (em andamento)">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 ${sequencia.mesAtualNoRitmo ? "border-accent bg-accent-light text-accent" : "border-dashed border-warning text-warning"}`}
            >
              <Flame size={14} />
              <span className="sr-only">Mês atual, {sequencia.mesAtualNoRitmo ? "no ritmo" : "ainda fora da meta"}</span>
            </span>
            <span className="text-[10px] font-bold uppercase text-foreground">{nomeDoMes(mesAtual.competencia, "short").slice(0, 3)}</span>
          </li>
        </ol>
      </div>

      {historico.length === 0 && (
        <p className="mt-3 text-xs text-muted-light">O histórico aparece quando o primeiro mês com movimentação fechar.</p>
      )}
    </section>
  );
}
