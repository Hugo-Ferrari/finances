import { lerPrint } from "../lib/ocr";
import { ComprovanteLido } from "../types/comprovante";
import api from "./api";

/** PDF: a API lê o texto e descarta o arquivo. Print: é lido aqui e só o texto é enviado. */
export async function lerComprovante(
  arquivo: File,
  aoProgredir: (fracao: number) => void,
): Promise<ComprovanteLido> {
  if (arquivo.type === "application/pdf") {
    const formData = new FormData();
    formData.append("arquivo", arquivo);
    return (await api.post("/comprovante/pdf", formData)).data;
  }
  const textos = await lerPrint(arquivo, aoProgredir);
  return (await api.post("/comprovante/texto", { textos })).data;
}
