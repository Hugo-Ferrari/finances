import { normalizarTexto } from './texto';

/** Como cada banco aparece escrito nos comprovantes (texto já normalizado). */
const BANCOS: { nome: string; regex: RegExp }[] = [
  { nome: 'Nubank', regex: /\b(nubank|nu pagamentos|nu financeira)\b/ },
  { nome: 'Caixa', regex: /\b(caixa economica|caixa tem|cef)\b/ },
  { nome: 'Itaú', regex: /\bitau\b/ },
  { nome: 'Bradesco', regex: /\bbradesco\b/ },
  { nome: 'Banco do Brasil', regex: /\b(banco do brasil|bco do brasil)\b/ },
  { nome: 'Santander', regex: /\bsantander\b/ },
  { nome: 'Mercado Pago', regex: /\bmercado ?pago\b/ },
  { nome: 'Inter', regex: /\b(banco inter|bancointer|inter pag)\b/ },
  { nome: 'PicPay', regex: /\bpicpay\b/ },
  { nome: 'C6 Bank', regex: /\b(c6 ?bank|banco c6|bco c6)\b/ },
  { nome: 'PagBank', regex: /\b(pagbank|pagseguro)\b/ },
  { nome: 'Neon', regex: /\b(banco neon|neon pagamentos)\b/ },
  { nome: 'InfinitePay', regex: /\b(infinite ?pay|cloudwalk)\b/ },
  { nome: '99Pay', regex: /\b99 ?pay\b/ },
  { nome: 'Sicredi', regex: /\bsicredi\b/ },
  { nome: 'Sicoob', regex: /\b(sicoob|bancoob)\b/ },
  { nome: 'BTG Pactual', regex: /\bbtg\b/ },
  { nome: 'Banco Pan', regex: /\b(banco pan|bco pan)\b/ },
  { nome: 'Safra', regex: /\b(banco safra|safra pay)\b/ },
  { nome: 'XP', regex: /\b(banco xp|xp investimentos)\b/ },
  { nome: 'Banrisul', regex: /\bbanrisul\b/ },
  { nome: 'Banco BV', regex: /\b(banco bv|banco votorantim)\b/ },
];

/**
 * Bancos cujas regras já foram conferidas com comprovantes reais. Só entra
 * aqui quem tiver teste em `leitura.spec.ts` feito a partir de um original.
 */
export const BANCOS_TESTADOS: readonly string[] = [];

const LINHA_DE_INSTITUICAO = /\b(instituicao|banco|agencia)\b\s*:?/;

/**
 * Banco que emitiu o comprovante. O banco da outra pessoa também costuma
 * aparecer, então só responde quando sobra um único nome; na dúvida, null.
 */
export function identificarBanco(textoOriginal: string): string | null {
  const linhas = normalizarTexto(textoOriginal).split('\n');
  const achar = (lista: string[]) =>
    new Set(
      BANCOS.filter((b) => lista.some((l) => b.regex.test(l))).map(
        (b) => b.nome,
      ),
    );
  // Sem as linhas "Instituição: ..." e a linha logo depois do rótulo sozinho.
  const semInstituicoes = linhas.filter(
    (l, i) =>
      !/^(instituicao\b|banco\s*:)/.test(l) &&
      !(i > 0 && /^(instituicao|banco)\s*:?$/.test(linhas[i - 1])),
  );
  const emissor = achar(semInstituicoes);
  if (emissor.size === 1) return [...emissor][0];
  if (emissor.size > 1) return null;
  const todos = achar(linhas.filter((l) => LINHA_DE_INSTITUICAO.test(l)));
  return todos.size === 1 ? [...todos][0] : null;
}
