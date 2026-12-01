import { Flag, Pencil, PartyPopper } from "lucide-react";
import { formatarData, formatarMoeda } from "@/app/lib/formatters";
import { ResumoCaixinha } from "@/app/types/caixinha";

interface ObjetivoCaixinhaProps {
  caixinha: ResumoCaixinha;
  hoje: string;
  onEditar: () => void;
}

/** Objetivo da caixinha: progresso e quanto guardar por mês até o prazo. */
export default function ObjetivoCaixinha({ caixinha, hoje, onEditar }: ObjetivoCaixinhaProps) {
  if (caixinha.valorMeta === null) {
    return (
      <section className="flex flex-col items-start gap-4 rounded-2xl border-2 border-dashed border-border bg-surface/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-light text-accent">
            <Flag size={20} />
          </span>
          <div>
            <h2 className="font-bold text-primary">Tem um objetivo para esse dinheiro?</h2>
            <p className="mt-0.5 text-sm text-muted">
              Defina quanto quer juntar e até quando. Mostramos o progresso e quanto guardar por mês.
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary h-10 w-full shrink-0 sm:w-auto" onClick={onEditar}>
          Definir objetivo
        </button>
      </section>
    );
  }

  const meta = caixinha.valorMeta;
  const falta = Math.max(0, meta - caixinha.saldo);
  const pct = Math.min(100, Math.round((caixinha.saldo / meta) * 100));
  const concluido = falta === 0;
  const vencido = !concluido && caixinha.dataAlvo !== null && caixinha.dataAlvo < hoje;
  const meses =
    caixinha.dataAlvo && !vencido
      ? Math.max(1, Math.ceil((Date.parse(`${caixinha.dataAlvo}T12:00:00`) - Date.parse(`${hoje}T12:00:00`)) / (30.44 * 86_400_000)))
      : null;

  let texto: string;
  if (concluido) texto = "Objetivo alcançado! Você pode definir um valor maior para continuar.";
  else if (vencido) texto = `O prazo era ${formatarData(caixinha.dataAlvo!)}. Faltaram ${formatarMoeda(falta)}: que tal um novo prazo?`;
  else if (meses) texto = `Faltam ${formatarMoeda(falta)}. Guarde cerca de ${formatarMoeda(falta / meses)} por mês até ${formatarData(caixinha.dataAlvo!)}.`;
  else texto = `Faltam ${formatarMoeda(falta)}. Defina um prazo para saber quanto guardar por mês.`;

  return (
    <section className="card p-5 sm:p-6" aria-label="Objetivo da caixinha">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${concluido ? "bg-income-light text-income" : "bg-accent-light text-accent"}`}
          >
            {concluido ? <PartyPopper size={20} /> : <Flag size={20} />}
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-primary">Objetivo</h2>
            <p className="num text-sm text-muted">
              <strong className="text-foreground">{formatarMoeda(caixinha.saldo)}</strong> de {formatarMoeda(meta)}
              {caixinha.dataAlvo && ` · até ${formatarData(caixinha.dataAlvo)}`}
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost h-9 shrink-0 px-3 text-sm" onClick={onEditar} aria-label="Editar objetivo">
          <Pencil size={14} /> <span className="hidden sm:inline">Editar</span>
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="progress h-3 flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progresso do objetivo">
          <span className={concluido ? "bg-income" : vencido ? "bg-expense" : "bg-accent"} style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <span className="num w-11 text-right text-sm font-bold text-foreground">{pct}%</span>
      </div>
      <p className={`mt-3 text-sm ${vencido ? "text-expense" : concluido ? "text-income" : "text-muted"}`}>{texto}</p>
    </section>
  );
}
