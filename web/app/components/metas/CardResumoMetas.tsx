import Link from "next/link";
import { ChevronRight, Flame, Trophy } from "lucide-react";
import { ResumoMetas, StatusMes } from "@/app/types/metas";
import { Medalha } from "./GradeConquistas";

const STATUS: Record<StatusMes, { rotulo: string; classe: string }> = {
  NO_RITMO: { rotulo: "Meta no ritmo", classe: "bg-income-light text-income" },
  PERTO: { rotulo: "Quase lá", classe: "bg-warning-light text-warning" },
  EM_RISCO: { rotulo: "Meta em risco", classe: "bg-expense-light text-expense" },
  NEGATIVO: { rotulo: "No vermelho", classe: "bg-expense-light text-expense" },
  SEM_RENDA: { rotulo: "Sem entradas", classe: "bg-surface-dim text-muted" },
};

/** Atalho do dashboard: sequência, meta do mês e últimas conquistas. */
export default function CardResumoMetas({ metas }: { metas: ResumoMetas }) {
  const ganhas = metas.conquistas.filter((c) => c.desbloqueada);
  const novas = ganhas.filter((c) => c.nova).length;
  const recentes = [...ganhas]
    .sort((a, b) => (b.desbloqueadaEm ?? "").localeCompare(a.desbloqueadaEm ?? ""))
    .slice(0, 4);
  const pct = Math.round(metas.mesAtual.progresso * 100);
  const status = STATUS[metas.mesAtual.status];

  return (
    <Link href="/metas" className="card group block p-5 transition hover:-translate-y-0.5 hover:shadow-md sm:p-6" aria-label="Metas e conquistas">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-primary">Metas e conquistas</h2>
        <ChevronRight size={18} className="text-muted-light transition group-hover:text-accent" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-hover p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Flame size={14} className={metas.sequencia.atual > 0 ? "text-orange-500" : "text-muted-light"} /> Sequência
          </p>
          <p className="num mt-1 text-xl font-extrabold text-foreground">
            {metas.sequencia.atual} <span className="text-sm font-semibold text-muted">{metas.sequencia.atual === 1 ? "mês" : "meses"}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-surface-hover p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Trophy size={14} className="text-warning" /> Conquistas
          </p>
          <p className="num mt-1 text-xl font-extrabold text-foreground">
            {ganhas.length}
            <span className="text-sm font-semibold text-muted">/{metas.conquistas.length}</span>
          </p>
        </div>
      </div>

      {metas.mesAtual.status !== "SEM_RENDA" && (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`badge ${status.classe}`}>{status.rotulo}</span>
            <span className="num font-bold text-foreground">{pct}% da meta guardada</span>
          </div>
          <div className="progress mt-2">
            <span
              className={metas.mesAtual.status === "NO_RITMO" ? "bg-income" : metas.mesAtual.status === "PERTO" ? "bg-warning" : "bg-expense"}
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
          </div>
        </div>
      )}

      {recentes.length > 0 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex -space-x-1.5">
            {recentes.map((c) => (
              <span key={c.codigo} title={c.titulo} className="rounded-xl ring-2 ring-surface">
                <Medalha conquista={c} tamanho={34} />
              </span>
            ))}
          </div>
          {novas > 0 && (
            <span className="badge animate-pop bg-accent text-white">
              {novas} {novas === 1 ? "nova" : "novas"}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
