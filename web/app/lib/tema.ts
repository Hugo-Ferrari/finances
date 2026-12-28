import { useSyncExternalStore } from "react";
import { CHAVE_TEMA as CHAVE, EVENTO_TEMA as EVENTO } from "./tema-script";

export type Tema = "claro" | "escuro" | "auto";

function lerTema(): Tema {
  try {
    const salvo = localStorage.getItem(CHAVE);
    return salvo === "claro" || salvo === "escuro" ? salvo : "auto";
  } catch {
    return "auto";
  }
}

export function trocarTema(tema: Tema) {
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    // Navegador sem localStorage: não dá para guardar a escolha.
  }
  window.dispatchEvent(new Event(EVENTO));
}

function assinar(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

export function useTema(): Tema {
  return useSyncExternalStore(assinar, lerTema, () => "auto");
}
