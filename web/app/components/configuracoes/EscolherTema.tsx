"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Tema, trocarTema, useTema } from "@/app/lib/tema";

const OPCOES = [
  { id: "claro", rotulo: "Claro", Icone: Sun },
  { id: "escuro", rotulo: "Escuro", Icone: Moon },
  { id: "auto", rotulo: "Automático", Icone: Monitor },
] satisfies { id: Tema; rotulo: string; Icone: typeof Sun }[];

export default function EscolherTema() {
  const tema = useTema();
  return (
    <div className="rounded-xl border border-border p-4">
      <strong className="block text-sm text-foreground">Aparência</strong>
      <span className="mt-1 block text-xs leading-5 text-muted">
        Automático segue o tema do seu aparelho
      </span>
      <div role="radiogroup" aria-label="Aparência" className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-surface-dim p-1">
        {OPCOES.map(({ id, rotulo, Icone }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={tema === id}
            onClick={() => trocarTema(id)}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              tema === id ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            <Icone size={14} /> {rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}
