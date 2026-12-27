/** Utilitário para formatar valores em BRL */
export function formatarMoeda(valor: number | string): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(valor));
}

/** Máscara de dinheiro: os dois últimos dígitos são os centavos ("1234" → "12,34"). */
export function formatarDigitosMoeda(texto: string): string {
  // 11 dígitos = até 999.999.999,99
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11).padStart(3, "0");
  const reais = digitos.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ".");
  return `${reais},${digitos.slice(-2)}`;
}

/** Formata data para exibição no padrão brasileiro */
export function formatarData(data: string | Date): string {
  const d = typeof data === "string" ? new Date(`${data.slice(0, 10)}T00:00:00`) : data;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Capitaliza a primeira letra de uma string */
export function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

/** Trunca um texto em determinado número de caracteres */
export function truncate(str: string, max: number): string {
  if (str.length <= max) return str;
  return str.slice(0, max).trimEnd() + "…";
}

/** Data local no formato AAAA-MM-DD (o mesmo do <input type="date">). */
export function paraDiaISO(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Primeiro e último dia do mês atual, no formato AAAA-MM-DD. */
/** Do 1º dia de `meses - 1` meses atrás até o fim do mês atual (AAAA-MM-DD). */
export function intervaloUltimosMeses(meses: number): { inicio: string; fim: string } {
  const hoje = new Date();
  return {
    inicio: paraDiaISO(new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1), 1)),
    fim: paraDiaISO(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)),
  };
}

export function intervaloMesAtual(): { inicio: string; fim: string } {
  const hoje = new Date();
  return {
    inicio: paraDiaISO(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
    fim: paraDiaISO(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)),
  };
}
