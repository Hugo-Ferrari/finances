export const TIPOS_TRANSACAO = ['ENTRADA', 'SAIDA'] as const;
export type TipoTransacao = (typeof TIPOS_TRANSACAO)[number];

export const TAMANHO_MAXIMO_ARQUIVO = 5 * 1024 * 1024;
/** Um comprovante tem 1 ou 2 páginas: texto maior que isso não é comprovante. */
export const TAMANHO_MAXIMO_TEXTO = 20_000;
