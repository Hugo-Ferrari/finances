"use client";

import { useMemo, useState } from "react";
import { Lock, Trophy } from "lucide-react";
import { formatarData } from "@/app/lib/formatters";
import { Conquista } from "@/app/types/metas";
import { ICONES, NOMES_CATEGORIA, NOMES_NIVEL, ORDEM_CATEGORIA, progressoConquista } from "./utils";

type Filtro = "todas" | "desbloqueadas" | "faltam";

const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "desbloqueadas", rotulo: "Desbloqueadas" },
  { id: "faltam", rotulo: "A conquistar" },
];

export function Medalha({ conquista, tamanho = 44 }: { conquista: Conquista; tamanho?: number }) {
  const Icone = conquista.desbloqueada ? (ICONES[conquista.icone] ?? Trophy) : Lock;
  return (
    <span
      className="medalha"
      data-nivel={conquista.nivel}
      data-bloqueada={!conquista.desbloqueada}
      style={{ width: tamanho, height: tamanho }}
      aria-hidden="true"
    >
      <Icone size={Math.round(tamanho * 0.45)} />
    </span>
  );
}

function ItemConquista({ c }: { c: Conquista }) {
  const pct = Math.round(c.progresso * 100);
  return (
    <li
      className={`relative flex gap-3.5 rounded-2xl border p-4 transition ${
        c.desbloqueada ? "border-border bg-surface" : "border-dashed border-border bg-surface-hover/60"
      } ${c.nova ? "ring-2 ring-accent/40" : ""}`}
    >
      <Medalha conquista={c} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={`font-bold leading-5 ${c.desbloqueada ? "text-foreground" : "text-muted"}`}>{c.titulo}</p>
          {c.nova && <span className="badge animate-pop shrink-0 bg-accent text-white">Nova</span>}
        </div>
        <p className="nivel-texto mt-0.5 text-[11px] font-bold uppercase tracking-wide" data-nivel={c.nivel}>
          {NOMES_NIVEL[c.nivel]}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted">{c.descricao}</p>
        {c.desbloqueada ? (
          c.desbloqueadaEm && <p className="mt-2 text-[11px] font-medium text-income">Desbloqueada em {formatarData(c.desbloqueadaEm)}</p>
        ) : (
          <div className="mt-2.5">
            <div className="progress h-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Progresso de ${c.titulo}`}>
              <span className="bg-accent" style={{ width: `${pct}%` }} />
            </div>
            <p className="num mt-1.5 text-[11px] text-muted-light">{progressoConquista(c)}</p>
          </div>
        )}
      </div>
    </li>
  );
}

/** Todas as conquistas, agrupadas por tema, com filtro e o progresso das que faltam. */
export default function GradeConquistas({ conquistas }: { conquistas: Conquista[] }) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const total = conquistas.length;
  const ganhas = conquistas.filter((c) => c.desbloqueada).length;
  const pct = total ? Math.round((ganhas / total) * 100) : 0;

  const grupos = useMemo(() => {
    const lista = conquistas.filter((c) =>
      filtro === "todas" ? true : filtro === "desbloqueadas" ? c.desbloqueada : !c.desbloqueada,
    );
    return ORDEM_CATEGORIA.map((categoria) => ({
      categoria,
      // Desbloqueadas primeiro; entre as que faltam, as mais perto de sair.
      itens: lista
        .filter((c) => c.categoria === categoria)
        .sort((a, b) => Number(b.desbloqueada) - Number(a.desbloqueada) || b.progresso - a.progresso),
    })).filter((g) => g.itens.length);
  }, [conquistas, filtro]);

  return (
    <section className="card p-5 sm:p-6" aria-label="Conquistas" id="conquistas">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-warning-light text-warning">
            <Trophy size={21} />
          </span>
          <div>
            <h2 className="text-base font-bold text-primary">Conquistas</h2>
            <p className="num text-sm text-muted">
              {ganhas} de {total} desbloqueadas
            </p>
          </div>
        </div>
        <div className="flex gap-1 rounded-xl bg-surface-dim p-1" role="tablist" aria-label="Filtrar conquistas">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
                filtro === f.id ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="progress flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Conquistas desbloqueadas">
          <span className="bg-warning" style={{ width: `${pct}%` }} />
        </div>
        <span className="num text-xs font-bold text-foreground">{pct}%</span>
      </div>

      {grupos.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-surface-hover px-4 py-6 text-center text-sm text-muted">
          {filtro === "desbloqueadas" ? "Nenhuma conquista ainda. Comece registrando suas transações!" : "Você desbloqueou todas as conquistas. Incrível!"}
        </p>
      ) : (
        <div className="mt-6 flex flex-col gap-7">
          {grupos.map((g) => (
            <div key={g.categoria}>
              <h3 className="mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-[0.14em] text-muted">
                {NOMES_CATEGORIA[g.categoria]}
                <span className="num font-semibold normal-case tracking-normal text-muted-light">
                  {conquistas.filter((c) => c.categoria === g.categoria && c.desbloqueada).length}/
                  {conquistas.filter((c) => c.categoria === g.categoria).length}
                </span>
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {g.itens.map((c) => (
                  <ItemConquista key={c.codigo} c={c} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
