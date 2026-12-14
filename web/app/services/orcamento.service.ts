import { CreateOrcamento } from "../types/orcamento";
import { Orcamento } from "../lib/financas";
import api from "./api";

export async function listarOrcamento(): Promise<Orcamento[]> {
  return (await api.get("/orcamento")).data;
}

export async function criarOrcamento(dados: CreateOrcamento): Promise<Orcamento> {
  return (await api.post("/orcamento", dados)).data;
}

export async function atualizarOrcamento(id: number, valor: number): Promise<Orcamento> {
  return (await api.patch(`/orcamento/${id}`, { valor })).data;
}

export async function excluirOrcamento(id: number) {
  return (await api.delete(`/orcamento/${id}`)).data;
}
