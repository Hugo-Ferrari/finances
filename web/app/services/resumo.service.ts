import { Aviso, ResumoAssinaturas, ResumoDoMes, StatusAssinatura } from "../types/resumo";
import api from "./api";

export async function obterResumoDoMes(mes: string): Promise<ResumoDoMes> {
  return (await api.get("/resumo/mes", { params: { mes } })).data;
}

export async function obterAssinaturas(): Promise<ResumoAssinaturas> {
  return (await api.get("/resumo/assinaturas")).data;
}

export async function decidirAssinatura(chave: string, status: StatusAssinatura) {
  return (await api.put("/resumo/assinaturas", { chave, status })).data;
}

export async function listarAvisos(): Promise<Aviso[]> {
  return (await api.get("/notificacao")).data;
}

export async function marcarAvisosLidos() {
  return (await api.post("/notificacao/lidas")).data;
}
