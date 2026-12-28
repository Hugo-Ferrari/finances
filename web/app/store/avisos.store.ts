import { create } from "zustand";
import { listarAvisos } from "../services/resumo.service";

interface AvisosState {
  /** Avisos ainda não lidos (número no sino do topo). */
  naoLidos: number;
  definir: (n: number) => void;
  atualizar: () => Promise<void>;
}

export const useAvisosStore = create<AvisosState>((set) => ({
  naoLidos: 0,
  definir: (naoLidos) => set({ naoLidos }),
  atualizar: async () => {
    try {
      const avisos = await listarAvisos();
      set({ naoLidos: avisos.filter((a) => !a.lida).length });
    } catch {
      // Só o número do sino: sem conexão, fica como está.
    }
  },
}));
