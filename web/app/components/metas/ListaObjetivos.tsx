import Link from "next/link";
import { ChevronRight, Flag, Plus } from "lucide-react";
import { formatarData, formatarMoeda } from "@/app/lib/formatters";
import { Objetivo } from "@/app/types/metas";
import { mesAno, STATUS_OBJETIVO } from "./utils";

function detalhe(o: Objetivo): string {
  switch (o.status) {
    case "CONCLUIDO":
      return "Objetivo alcançado! Defina um novo valor para continuar.";
    case "VENCIDO":
      return `O prazo era ${formatarData(o.dataAlvo!)}. Faltaram ${formatarMoeda(o.falta)}.`;
    case "SEM_PRAZO":
      return o.previsao
        ? `Faltam ${formatarMoeda(o.falta)}. No seu ritmo, você chega lá em ${mesAno(o.previsao)}.`
        : `Faltam ${formatarMoeda(o.falta)}. Defina um prazo para saber quanto guardar por mês.`;
    default:
      return `Guarde ${formatarMoeda(o.porMes ?? 0)} por mês até ${formatarData(o.dataAlvo!)}.${
        o.status === "ATRASADO" && o.ritmoMensal > 0 ? ` Hoje você guarda ${formatarMoeda(o.ritmoMensal)}/mês.` : ""
      }`;
  }
}

/** Objetivos definidos nas caixinhas, com o progresso de cada um. */
export default function ListaObjetivos({ objetivos }: { objetivos: Objetivo[] }) {
  return (
    <section className="card p-5 sm:p-6" aria-label="Objetivos">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-primary">Objetivos</h2>
          <p className="mt-0.5 text-sm text-muted">Quanto falta para cada sonho</p>
        </div>
        <Link href="/caixinhas/nova" className="btn btn-ghost h-9 px-3 text-sm">
          <Plus size={15} /> Novo
        </Link>
      </div>

      {objetivos.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-border px-4 py-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-light text-accent">
            <Flag size={20} />
          </span>
          <p className="mt-3 text-sm font-semibold text-foreground">Nenhum objetivo ainda</p>
          <p className="mt-1 max-w-xs text-xs leading-5 text-muted">
            Abra uma caixinha e defina quanto quer juntar e até quando. A gente calcula quanto guardar por mês.
          </p>
          <Link href="/caixinhas" className="btn btn-primary mt-4 h-10">Ir para as caixinhas</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {objetivos.map((o) => {
            const s = STATUS_OBJETIVO[o.status];
            const pct = Math.round(o.progresso * 100);
            return (
              <li key={o.caixinhaId}>
                <Link
                  href={`/caixinhas/${o.caixinhaId}`}
                  className="group block rounded-2xl border border-border p-4 transition hover:border-accent/40 hover:bg-surface-hover"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">{o.nome}</p>
                      <p className="num mt-0.5 text-sm text-muted">
                        <strong className="text-foreground">{formatarMoeda(o.saldo)}</strong> de {formatarMoeda(o.valorMeta)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className={`badge ${s.classe}`}>{s.rotulo}</span>
                      <ChevronRight size={16} className="text-muted-light transition group-hover:text-accent" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="progress flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Progresso de ${o.nome}`}>
                      <span className={s.barra} style={{ width: `${Math.max(pct, 2)}%` }} />
                    </div>
                    <span className="num w-10 text-right text-xs font-bold text-foreground">{pct}%</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted">{detalhe(o)}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
