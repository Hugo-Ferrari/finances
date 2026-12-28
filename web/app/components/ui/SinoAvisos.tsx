"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import { ICONES_AVISO } from "@/app/lib/avisos";
import { listarAvisos, marcarAvisosLidos } from "@/app/services/resumo.service";
import { useAvisosStore } from "@/app/store/avisos.store";
import { Aviso } from "@/app/types/resumo";

/** Sino do topo: mostra os avisos sem sair da tela. */
export default function SinoAvisos() {
  const naoLidos = useAvisosStore((s) => s.naoLidos);
  const definirNaoLidos = useAvisosStore((s) => s.definir);
  const [aberto, setAberto] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [erro, setErro] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const noEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    };
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    };
    window.addEventListener("keydown", noEsc);
    window.addEventListener("pointerdown", fora);
    return () => {
      window.removeEventListener("keydown", noEsc);
      window.removeEventListener("pointerdown", fora);
    };
  }, [aberto]);

  function carregar() {
    setErro(false);
    listarAvisos()
      .then((lista) => {
        setAvisos(lista);
        if (lista.some((a) => !a.lida)) {
          marcarAvisosLidos()
            .then(() => definirNaoLidos(0))
            .catch(() => undefined);
        }
      })
      .catch(() => setErro(true));
  }

  function alternar() {
    if (!aberto) carregar();
    setAberto(!aberto);
  }

  return (
    <div ref={raiz} className="absolute right-0 top-0 lg:relative lg:shrink-0 lg:self-start">
      <button
        ref={botao}
        type="button"
        onClick={alternar}
        aria-expanded={aberto}
        aria-label={naoLidos ? `Avisos, ${naoLidos} não lidos` : "Avisos"}
        className={`relative flex h-11 w-11 items-center justify-center rounded-2xl border transition-colors ${
          aberto
            ? "border-accent bg-accent-light text-accent"
            : "border-border bg-surface text-muted hover:border-accent hover:text-accent"
        }`}
      >
        <Bell size={20} />
        {naoLidos > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-expense px-1 text-[11px] font-bold leading-none text-white ring-2 ring-background">
            {naoLidos > 9 ? "9+" : naoLidos}
          </span>
        )}
      </button>

      {aberto && (
        <section
          aria-label="Avisos"
          className="absolute right-0 top-full mt-2 w-[min(23rem,calc(100vw-2.5rem))] overflow-hidden rounded-3xl border border-border bg-surface"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          <h2 className="px-5 pb-2 pt-4 text-base font-extrabold text-foreground">Avisos</h2>
          {erro ? (
            <div className="px-5 pb-5 text-sm text-muted">
              Não foi possível carregar os avisos.
              <button type="button" className="btn btn-ghost mt-3 h-10 w-full" onClick={carregar}>Tentar novamente</button>
            </div>
          ) : !avisos ? (
            <div className="skeleton mx-5 mb-5 h-16" />
          ) : avisos.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-muted">Tudo em dia. Nenhuma conta vencendo e nenhum limite perto do fim.</p>
          ) : (
            <ul className="max-h-[min(22rem,55vh)] overflow-y-auto px-2 pb-2">
              {avisos.map((a) => {
                const { Icone, cor } = ICONES_AVISO[a.tipo];
                return (
                  <li key={a.chave}>
                    <Link href={a.href} onClick={() => setAberto(false)} className="flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-surface-hover">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${cor}`}><Icone size={18} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold leading-snug text-foreground">
                          {a.titulo}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted">{a.texto}</span>
                      </span>
                      {!a.lida && <i className="h-2 w-2 shrink-0 rounded-full bg-accent" role="img" aria-label="Novo" />}
                      <ChevronRight size={16} className="shrink-0 text-muted-light" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/avisos" onClick={() => setAberto(false)} className="block border-t border-border py-3 text-center text-sm font-bold text-accent hover:bg-surface-hover">
            Ver todos os avisos
          </Link>
        </section>
      )}
    </div>
  );
}
