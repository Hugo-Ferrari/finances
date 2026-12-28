export type CampoLido = "valor" | "data" | "tipoTransacao" | "descricao";

/** Resposta de POST /comprovante/pdf e /comprovante/texto. Nulo = não deu para ler com certeza. */
export interface ComprovanteLido {
  tipoTransacao: "ENTRADA" | "SAIDA" | null;
  valor: number | null;
  /** YYYY-MM-DD */
  data: string | null;
  descricao: string;
  categoriaId: number | null;
  categoriaNome: string | null;
  banco: string | null;
  /** Em branco ou preenchidos sem confirmação: a tela destaca. */
  conferir: CampoLido[];
  avisos: string[];
  origem: "pdf" | "print";
}
