import api from "./api";
import { ResumoMetas } from "../types/metas";

export async function obterMetas(): Promise<ResumoMetas> {
  return (await api.get("/metas")).data;
}

/** Tira o destaque "nova" das conquistas já mostradas. */
export async function marcarConquistasVistas(): Promise<{ marcadas: number }> {
  return (await api.post("/metas/conquistas/vistas")).data;
}
