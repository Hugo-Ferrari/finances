import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { ResumoMetas } from "@/app/types/metas";
import { ICONES, progressoConquista } from "./utils";

const CAMINHO = ["meta-1", "sequencia-3", "sequencia-6", "sequencia-12"];

/** As medalhas de meta em ordem, do bronze ao diamante, com a próxima em destaque. */
export default function CaminhoMedalhas({ metas }: { metas: ResumoMetas }) {
  const seq = metas.sequencia.atual;
  const itens = CAMINHO.flatMap((codigo) => {
    const c = metas.conquistas.find((x) => x.codigo === codigo);
    if (!c) return [];
    // A API mede a melhor sequência; para a próxima medalha vale a que está em andamento.
    return c.desbloqueada || !codigo.startsWith("sequencia-") ? c : { ...c, atual: seq, progresso: Math.min(1, seq / c.alvo) };
  });
  if (!itens.length) return null;
  const proxima = itens.find((c) => !c.desbloqueada)?.codigo;

  return (
    <section className="card p-6" aria-label="Caminho das medalhas">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-bold text-primary">Caminho das medalhas</h2>
        <Link href="/metas" className="flex items-center gap-1 text-xs text-muted hover:text-accent">
          {seq > 0 ? `${seq} ${seq === 1 ? "mês seguido" : "meses seguidos"} na meta` : "Ver todas as conquistas"} <ChevronRight size={14} />
        </Link>
      </div>
      <ol className="mt-5 grid gap-5 sm:grid-cols-4 sm:gap-0">
        {itens.map((c, i) => {
          const Icone = ICONES[c.icone] ?? Trophy;
          const faltam = Math.ceil(c.alvo - c.atual);
          const ehProxima = c.codigo === proxima;
          return (
            <li key={c.codigo} className="relative flex items-center gap-4 sm:flex-col sm:gap-2.5 sm:px-3 sm:text-center">
              {i < itens.length - 1 && (
                <span aria-hidden="true" className={`absolute left-[38px] top-[80px] h-4 w-[3px] rounded-full sm:left-[calc(50%+46px)] sm:right-[calc(-50%+46px)] sm:top-[38px] sm:h-[3px] sm:w-auto ${c.desbloqueada ? "bg-accent" : "bg-surface-dim"}`} />
              )}
              <span
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
                style={{ background: `conic-gradient(var(--accent) ${(c.desbloqueada ? 1 : c.progresso) * 100}%, var(--surface-dim) 0)` }}
              >
                <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-surface">
                  <span className={`medalha h-14 w-14 ${c.desbloqueada || ehProxima ? "" : "opacity-55"}`} style={{ borderRadius: "9999px" }} data-nivel={c.nivel}>
                    <Icone size={24} aria-hidden="true" />
                  </span>
                </span>
              </span>
              <div>
                <p className="text-sm font-extrabold text-primary">{c.titulo}</p>
                <p className="mt-0.5 text-xs leading-5 text-muted">{c.descricao}</p>
                <p className={`num text-xs leading-5 ${ehProxima ? "font-bold text-accent" : "text-muted"}`}>
                  {c.desbloqueada ? "Conquistada" : ehProxima && faltam === 1 && c.alvo > 1 ? "Falta só 1 mês" : progressoConquista(c)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
