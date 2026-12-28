"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, CircleCheck, Info, LucideIcon, TriangleAlert, X } from "lucide-react";
import { Alerta, TipoAlerta } from "@/app/types/metas";

const CHAVE = "finlogic:avisos-dispensados";

const ESTILO: Record<TipoAlerta, { icone: LucideIcon; caixa: string; cor: string }> = {
  perigo: { icone: TriangleAlert, caixa: "bg-expense-light", cor: "text-expense" },
  atencao: { icone: Bell, caixa: "bg-warning-light", cor: "text-warning" },
  sucesso: { icone: CircleCheck, caixa: "bg-income-light", cor: "text-income" },
  info: { icone: Info, caixa: "bg-primary-light", cor: "text-primary" },
};

function lerDispensados(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
    return Array.isArray(lista) ? lista.slice(-100) : [];
  } catch {
    return [];
  }
}

interface AvisosMetasProps {
  alertas: Alerta[];
  /** Quantos mostrar antes do "ver todos" (padrão: todos). */
  limite?: number;
  /** Texto quando não há avisos; sem ele o card some. */
  vazio?: string;
}

/** Avisos da meta do mês, orçamentos e objetivos. Cada aviso pode ser dispensado. */
export default function AvisosMetas({ alertas, limite, vazio }: AvisosMetasProps) {
  // Os alertas chegam depois do carregamento, então não há diferença com o HTML do servidor.
  const [dispensados, setDispensados] = useState<string[]>(lerDispensados);
  const [todos, setTodos] = useState(false);

  const visiveis = alertas.filter((a) => !dispensados.includes(a.id));
  const mostrados = limite && !todos ? visiveis.slice(0, limite) : visiveis;

  function dispensar(id: string) {
    const lista = [...dispensados, id];
    setDispensados(lista);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(lista.slice(-100)));
    } catch {
      /* sem armazenamento: o aviso some só nesta visita */
    }
  }

  if (!visiveis.length && !vazio) return null;

  return (
    <section className="card p-5 sm:p-6" aria-label="Avisos das metas">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-primary">Avisos das metas</h2>
          {visiveis.length > 0 && (
            <span className="num rounded-full bg-surface-dim px-2 py-0.5 text-xs font-bold text-muted">{visiveis.length}</span>
          )}
        </div>
        {limite && visiveis.length > limite && (
          <button type="button" onClick={() => setTodos((v) => !v)} className="text-sm font-semibold text-accent hover:underline">
            {todos ? "Ver menos" : "Ver todos"}
          </button>
        )}
      </div>

      {!visiveis.length ? (
        <p className="rounded-2xl bg-surface-hover px-4 py-5 text-center text-sm text-muted">{vazio}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {mostrados.map((a) => {
            const { icone: Icone, caixa, cor } = ESTILO[a.tipo];
            const conteudo = (
              <>
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface/70 ${cor}`}>
                  <Icone size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-bold ${cor}`}>{a.titulo}</span>
                  <span className="mt-0.5 block text-sm leading-5 text-foreground/80">{a.texto}</span>
                </span>
                {a.link && <ChevronRight size={16} className={`mt-2 shrink-0 ${cor} opacity-60`} />}
              </>
            );
            return (
              <li key={a.id} className={`relative flex rounded-2xl ${caixa} animate-fade-in`}>
                {a.link ? (
                  <Link href={a.link} className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl p-3.5 pr-10 transition hover:brightness-[0.98]">
                    {conteudo}
                  </Link>
                ) : (
                  <div className="flex min-w-0 flex-1 items-start gap-3 p-3.5 pr-10">{conteudo}</div>
                )}
                <button
                  type="button"
                  onClick={() => dispensar(a.id)}
                  aria-label={`Dispensar aviso: ${a.titulo}`}
                  className="absolute right-2 top-2 rounded-lg p-1.5 text-muted transition hover:bg-surface/70 hover:text-foreground"
                >
                  <X size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
