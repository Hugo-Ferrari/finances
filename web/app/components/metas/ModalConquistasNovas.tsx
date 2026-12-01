"use client";

import Modal from "@/app/components/caixinha/Modal";
import { Conquista } from "@/app/types/metas";
import { Medalha } from "./GradeConquistas";
import { NOMES_NIVEL } from "./utils";

const MAXIMO = 6;

/** Comemoração das conquistas que a pessoa ainda não viu. */
export default function ModalConquistasNovas({ novas, onFechar }: { novas: Conquista[]; onFechar: () => void }) {
  const mostradas = novas.slice(0, MAXIMO);
  const resto = novas.length - mostradas.length;
  const titulo = novas.length === 1 ? "Nova conquista! 🎉" : `${novas.length} novas conquistas! 🎉`;

  return (
    <Modal titulo={titulo} descricao="Seu esforço está dando resultado. Olha só o que você desbloqueou:" onFechar={onFechar}>
      <ul className="flex flex-col gap-2.5">
        {mostradas.map((c, i) => (
          <li
            key={c.codigo}
            className="animate-pop flex items-center gap-3 rounded-2xl bg-surface-hover p-3"
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <Medalha conquista={c} tamanho={44} />
            <div className="min-w-0">
              <p className="font-bold text-foreground">{c.titulo}</p>
              <p className="text-xs text-muted">
                <span className="nivel-texto font-bold" data-nivel={c.nivel}>{NOMES_NIVEL[c.nivel]}</span> · {c.descricao}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {resto > 0 && <p className="mt-3 text-center text-sm text-muted">e mais {resto} na lista de conquistas.</p>}
      <div className="modal-actions mt-5">
        <button type="button" className="btn btn-primary h-10" onClick={onFechar}>
          Continuar
        </button>
      </div>
    </Modal>
  );
}
