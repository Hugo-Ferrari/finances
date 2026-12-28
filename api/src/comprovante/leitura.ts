import { TipoTransacao } from './comprovante.constants';
import { normalizarTexto, separarLinhas } from './texto';

/**
 * Leitura de comprovantes por regras, a partir do texto do PDF ou do OCR.
 *
 * Princípio: errar é pior do que não ler. Um campo só é preenchido quando o
 * comprovante diz aquilo claramente; se houver dois candidatos diferentes, ele
 * volta nulo. Campos preenchidos por evidência mais fraca vêm em `conferir`.
 */
export type CampoLido = 'valor' | 'data' | 'tipoTransacao' | 'descricao';

export interface Leitura {
  valor: number | null;
  /** YYYY-MM-DD */
  data: string | null;
  tipoTransacao: TipoTransacao | null;
  descricao: string;
  conferir: CampoLido[];
  avisos: string[];
}

export interface ContextoLeitura {
  /** YYYY-MM-DD: um pagamento não pode ter data futura. */
  hoje: string;
  /** Nome no cadastro: diz se a pessoa pagou ou recebeu. */
  nomeUsuario?: string;
}

interface Achado<T> {
  valor: T | null;
  /** false = evidência fraca ou conflito: a pessoa precisa conferir. */
  certo: boolean;
}
const NADA = { valor: null, certo: false };

// ── Valor ────────────────────────────────────────────────────────────────

/**
 * "R$ 1.234,56", "1.234,56" ou "1234,56". Não aceita um pedaço de número maior
 * ("1 234,56" ou "1.2345,67" não viram 234,56 nem 2345,67).
 */
const VALOR =
  /(?<![\d.,a-z])(?<!\d )(r[$s]\s*)?(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?![\d,]|\.\d)/g;

const VALOR_IGNORADO =
  /\b(tarifa|saldo|juros|multa|descontos?|abatimento|limite|taxas?|encargos?|iof|cashback|subtotal|troco|tributos?|impostos?|original|nominal|do documento|do titulo|unitario|parcelas?|dinheiro|minimo)\b/;
/** Diz qual foi o valor efetivamente pago: ganha dos outros rótulos. */
const VALOR_PAGO =
  /\b(valor (total )?(pago|cobrado|debitado|a pagar)|total (pago|a pagar|cobrado))\b/;
const VALOR_ROTULADO = /\b(valor|total|quantia|montante|importancia)\b/;

function valoresDaLinha(linha: string): { valor: number; reais: boolean }[] {
  return [...linha.matchAll(VALOR)]
    .map((m) => ({
      valor: Number(`${m[2].replace(/\./g, '')}.${m[3]}`),
      reais: Boolean(m[1]),
    }))
    .filter((v) => v.valor > 0);
}

/** O OCR troca O por 0 e l por 1; só corrige logo depois de "R$". */
function corrigirOcr(linha: string): string {
  return linha.replace(
    /(r\$\s*)([\doil.,]*\d[\doil.,]*)/g,
    (_, rs, n: string) => `${rs}${n.replace(/o/g, '0').replace(/[il]/g, '1')}`,
  );
}

function lerValor(linhas: string[]): Achado<number> {
  const pagos = new Set<number>();
  const rotulados = new Set<number>();
  const soltos = new Set<number>();

  linhas.forEach((linha, i) => {
    if (VALOR_IGNORADO.test(linha)) return;
    const aqui = valoresDaLinha(linha);
    aqui.filter((v) => v.reais).forEach((v) => soltos.add(v.valor));
    if (!VALOR_ROTULADO.test(linha)) return;

    const destino = VALOR_PAGO.test(linha) ? pagos : rotulados;
    if (aqui.length) {
      aqui.forEach((v) => destino.add(v.valor));
      return;
    }
    // Rótulo sozinho: o valor é o começo da linha de baixo.
    const seguinte = linhas[i + 1];
    if (seguinte && /^[-+]?\s*(r[$s])?\s*\d/.test(seguinte)) {
      valoresDaLinha(seguinte).forEach((v) => destino.add(v.valor));
    }
  });

  for (const grupo of [pagos, rotulados]) {
    if (grupo.size === 1) return { valor: [...grupo][0], certo: true };
    if (grupo.size > 1) return NADA;
  }
  // Sem rótulo, só serve se for o único valor em reais do comprovante.
  return soltos.size === 1 ? { valor: [...soltos][0], certo: false } : NADA;
}

// ── Data ─────────────────────────────────────────────────────────────────

const MESES = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');

function montarData(dia: number, mes: number, ano: number): string | null {
  if (ano < 100) ano += 2000;
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const existe =
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia;
  return existe && ano >= 2000 ? data.toISOString().slice(0, 10) : null;
}

const DATAS: {
  regex: RegExp;
  montar: (m: RegExpMatchArray) => string | null;
}[] = [
  // 05/11/2026, 05-11-2026, 05.11.26
  {
    regex:
      /(?<![\d/.-])(\d{1,2})([/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d/]|[.-]\d)/g,
    montar: (m) => montarData(+m[1], +m[3], +m[4]),
  },
  // 2026-11-05
  {
    regex: /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?!\d|-)/g,
    montar: (m) => montarData(+m[3], +m[2], +m[1]),
  },
  // 05 nov 2026, 05/nov/2026, 5 de novembro de 2026
  {
    regex:
      /(?<!\d)(\d{1,2})(?:\s+de\s+|[\s/.-]+)(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?,?(?:\s+de\s+|[\s/.-]+)(\d{4})(?!\d)/g,
    montar: (m) => montarData(+m[1], MESES.indexOf(m[2]) + 1, +m[3]),
  },
];

const DATA_IGNORADA =
  /\b(vencimento|vence|nascimento|validade|valido|expira|emissao|emitid[oa]|gerad[oa]|impress[oa]o?|consulta|agendad[oa]|agendamento|autenticacao|abertura|limite)\b/;
const DATA_ROTULADA =
  /\b(data|realizad[oa]|efetuad[oa]|efetivad[oa]|pag[oa] em|pagamento em|transferid[oa] em|recebid[oa] em|enviad[oa] em|feit[oa] em)\b/;
const HORA = /\b\d{1,2}(:|h)\d{2}/;

function datasDaLinha(linha: string): string[] {
  return DATAS.flatMap(({ regex, montar }) =>
    [...linha.matchAll(regex)].map(montar),
  ).filter((d): d is string => d !== null);
}

/**
 * O ID do Pix traz o momento do pagamento: E + 8 dígitos do banco + AAAAMMDDHHMM
 * + 11 caracteres. A hora é UTC pela norma, mas nem todo banco segue: devolve os
 * dias possíveis (o de Brasília primeiro).
 */
export function diasDoIdPix(texto: string): string[] {
  const m = texto
    .replace(/\s/g, '')
    .match(/e\d{8}(20\d{2})(\d{2})(\d{2})(\d{2})(\d{2})[a-z0-9]{11}/i);
  if (!m) return [];
  const utc = montarData(+m[3], +m[2], +m[1]);
  if (!utc || +m[4] > 23 || +m[5] > 59) return [];
  const brasilia = new Date(
    Date.parse(`${utc}T${m[4]}:${m[5]}:00Z`) - 3 * 3_600_000,
  )
    .toISOString()
    .slice(0, 10);
  return [...new Set([brasilia, utc])];
}

function lerData(
  linhas: string[],
  texto: string,
  hoje: string,
): Achado<string> {
  const rotuladas = new Set<string>();
  const soltas = new Set<string>();
  linhas.forEach((linha, i) => {
    const datas = datasDaLinha(linha);
    const anterior = linhas[i - 1] ?? '';
    // "Vencimento" sozinho na linha de cima fala da data desta linha.
    const herdaIgnorada =
      DATA_IGNORADA.test(anterior) && !datasDaLinha(anterior).length;
    if (DATA_IGNORADA.test(linha) || (herdaIgnorada && datas.length)) return;
    const rotulada =
      DATA_ROTULADA.test(linha) ||
      HORA.test(linha) ||
      (DATA_ROTULADA.test(anterior) && !datasDaLinha(anterior).length);
    datas.forEach((d) => (rotulada ? rotuladas : soltas).add(d));
  });

  const doPix = diasDoIdPix(texto);
  const passada = (a: Achado<string>) =>
    a.valor !== null && a.valor > hoje ? NADA : a;

  if (rotuladas.size > 1) return NADA;
  const lida = [...rotuladas][0] ?? (soltas.size === 1 ? [...soltas][0] : null);
  if (lida) {
    if (doPix.length) {
      return doPix.includes(lida)
        ? passada({ valor: lida, certo: true })
        : NADA;
    }
    return passada({ valor: lida, certo: rotuladas.size === 1 });
  }
  if (soltas.size > 1 || !doPix.length) return NADA;
  return passada({ valor: doPix[0], certo: doPix.length === 1 });
}

// ── Nomes ────────────────────────────────────────────────────────────────

const ROTULOS_DESTINO =
  '(?:dados d[eo] )?(?:para|destino|destinatario|favorecido|recebedor|nome do (?:recebedor|favorecido|destinatario|beneficiario)|beneficiario(?: final)?|cedente|quem recebeu|quem vai receber|pago para|enviado para|transferido para)';
const ROTULOS_ORIGEM =
  '(?:dados d[eo] )?(?:de|origem|pagador|remetente|nome do (?:pagador|remetente)|quem pagou|quem enviou|recebido de)';
const ROTULOS_LOJA =
  '(?:estabelecimento|nome do estabelecimento|loja|lojista|razao social|nome fantasia)';

/** Linhas que são rótulos ou dados bancários, nunca o nome de alguém. */
const NAO_E_NOME =
  /^(nome|cpf|cnpj|cpf\/cnpj|instituicao|banco|agencia|ag\b|conta|chave|tipo|data|hora|valor|total|id\b|codigo|autenticacao|para|de|origem|destino|pagador|recebedor|favorecido|beneficiario|descricao|mensagem|r\$|dados|comprovante|pix\b|telefone|e-?mail)\b/;

function limparNome(nome: string): string | null {
  const limpo = nome
    .replace(/\s*[-–|,(]?\s*\b(cpf|cnpj)\b.*$/i, '')
    .replace(/\d{2,3}\.?\d{3}\.?\d{3}[/-]?\d{0,4}-?\d{2}/g, '')
    .replace(/[*•]{2,}[\d.*•-]*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:–-]+|[\s:–-]+$/g, '');
  if (limpo.length < 2 || !/[a-zà-ú]{2}/i.test(limpo)) return null;
  return limpo.slice(0, 60).trim();
}

/** "Para: Fulano", "Para" e o nome embaixo, ou "Destino" / "Nome" / "Fulano". */
function lerNome(
  originais: string[],
  linhas: string[],
  rotulos: string,
): string | null {
  const naMesma = new RegExp(`^${rotulos}\\s*:\\s*(.+)$`);
  const sozinho = new RegExp(`^${rotulos}\\s*:?$`);
  // O trecho normalizado fica no fim da linha: pega o mesmo tanto da original.
  const original = (i: number, trecho: string) =>
    originais[i].slice(originais[i].length - trecho.length);
  const nomeValido = (i: number, trecho: string) =>
    NAO_E_NOME.test(trecho) ? null : limparNome(original(i, trecho));

  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(naMesma);
    if (m) {
      const nome = nomeValido(i, m[1]);
      if (nome) return nome;
      continue;
    }
    if (!sozinho.test(linhas[i])) continue;
    if (linhas[i + 1] !== undefined) {
      const nome = nomeValido(i + 1, linhas[i + 1]);
      if (nome) return nome;
    }
    // Bloco com vários dados: procura a linha "Nome" logo abaixo.
    for (let j = i + 1; j <= i + 5 && j < linhas.length; j++) {
      const rotulo = linhas[j].match(/^nome(?: completo)?\s*:?\s*(.*)$/);
      if (!rotulo) continue;
      const nome = rotulo[1]
        ? nomeValido(j, rotulo[1])
        : linhas[j + 1] !== undefined
          ? nomeValido(j + 1, linhas[j + 1])
          : null;
      if (nome) return nome;
    }
  }
  return null;
}

/** Cupom fiscal: a loja vem no topo, junto do CNPJ. */
function lerLoja(originais: string[], linhas: string[]): string | null {
  const rotulada = lerNome(originais, linhas, ROTULOS_LOJA);
  if (rotulada) return rotulada;
  const cnpj = linhas.findIndex((l) => /\bcnpj\b/.test(l));
  if (cnpj < 0 || cnpj > 6) return null;
  const antes = limparNome(originais[cnpj]);
  if (antes && !/^\W*cnpj/i.test(originais[cnpj])) return antes;
  const acima = linhas[cnpj - 1];
  return acima &&
    !NAO_E_NOME.test(acima) &&
    !/\b(nota|cupom|danfe|documento)\b/.test(acima)
    ? limparNome(originais[cnpj - 1])
    : null;
}

const palavras = (nome: string) =>
  normalizarTexto(nome)
    .split(/[^a-z]+/)
    .filter((p) => p.length > 2);

/** Mesmo primeiro nome e pelo menos mais um em comum ("Ana Souza" ≠ "Ana Lima"). */
export function mesmaPessoa(a: string | null, b: string | undefined): boolean {
  if (!a || !b) return false;
  const [pa, pb] = [palavras(a), palavras(b)];
  if (pa.length < 2 || pb.length < 2 || pa[0] !== pb[0]) return false;
  return pa.slice(1).some((p) => pb.slice(1).includes(p));
}

// ── Tipo ─────────────────────────────────────────────────────────────────

const ENTRADA =
  /\b(pix recebido|transferencia recebida|ted recebida|doc recebido|voce recebeu|recebimento de pix|deposito recebido|credito em conta|pagamento recebido|valor recebido)\b/;
const SAIDA =
  /\b(pix enviado|envio de pix|transferencia enviada|ted enviada|voce (enviou|pagou|transferiu)|pagamento (efetuado|realizado)|comprovante de pagamento|pagamento de (boleto|conta|titulo)|boleto pago|debito em conta|saque|compra (no|com|aprovada|realizada))\b/;
const CUPOM =
  /\b(cupom fiscal|nfc-?e|nota fiscal|danfe|extrato no\.?|via (do )?(cliente|estabelecimento))\b/;
/** Quem emite costuma ser quem pagou, mas quem recebe também guarda este papel. */
const PROVAVEL_SAIDA =
  /\b((pix|transferencia|ted) (realizad[oa]|efetuad[oa])|comprovante\b[^\n]*\b(pix|transferencia|ted|doc))\b/;

function lerTipo(
  texto: string,
  origem: string | null,
  destino: string | null,
  usuario: string | undefined,
): Achado<TipoTransacao> & { entreContas?: boolean } {
  const recebeu = mesmaPessoa(destino, usuario);
  const pagou = mesmaPessoa(origem, usuario);
  if (recebeu && pagou) return { ...NADA, entreContas: true };
  // O nome da própria pessoa vale mais: o "Pix enviado" pode ter vindo de quem pagou.
  if (recebeu) return { valor: 'ENTRADA', certo: true };
  if (pagou) return { valor: 'SAIDA', certo: true };

  const cupom = CUPOM.test(texto);
  const entrada = ENTRADA.test(texto) && !cupom;
  const saida = SAIDA.test(texto) || cupom;
  if (entrada && saida) return NADA;
  if (entrada) return { valor: 'ENTRADA', certo: true };
  if (saida) return { valor: 'SAIDA', certo: true };
  return PROVAVEL_SAIDA.test(texto) ? { valor: 'SAIDA', certo: false } : NADA;
}

// ── Descrição ────────────────────────────────────────────────────────────

/** Recado que a pessoa escreveu no Pix ("aluguel de novembro"). */
function lerMensagem(originais: string[], linhas: string[]): string | null {
  for (let i = 0; i < linhas.length; i++) {
    const m = linhas[i].match(
      /^(?:mensagem|descricao)(?: do pix| do pagamento)?\s*(?::\s*(.*))?$/,
    );
    if (!m) continue;
    const j = m[1] ? i : i + 1;
    const trecho = m[1] || linhas[j];
    if (!trecho || NAO_E_NOME.test(trecho)) continue;
    if (/^(sem |nao informad|nenhum|-+$)/.test(trecho)) continue;
    const recado = originais[j]
      .slice(originais[j].length - trecho.length)
      .trim();
    if (/[a-zà-ú]{2}/i.test(recado)) return recado.slice(0, 40).trim();
  }
  return null;
}

function montarDescricao(
  texto: string,
  tipo: TipoTransacao | null,
  nome: string | null,
  loja: string | null,
): string {
  const lugar = loja ?? nome;
  if (/\bboleto\b/.test(texto))
    return nome ? `Boleto ${nome}` : 'Pagamento de boleto';
  const pix = /\bpix\b/.test(texto);
  if (!pix && /\bsaque\b/.test(texto)) return 'Saque';
  if (!pix && (loja || CUPOM.test(texto) || /\b(compra|cartao)\b/.test(texto)))
    return lugar ? `Compra em ${lugar}` : 'Compra';
  const transferencia = /\b(transferencia|ted|doc)\b/.test(texto);
  if (!pix && !transferencia)
    return nome
      ? tipo === 'SAIDA'
        ? `Pagamento para ${nome}`
        : nome
      : tipo === 'SAIDA'
        ? 'Pagamento'
        : '';
  const meio = pix ? 'Pix' : 'Transferência';
  if (tipo === null) return nome ? `${meio} ${nome}` : meio;
  if (tipo === 'ENTRADA')
    return nome
      ? `${meio} de ${nome}`
      : `${meio} ${pix ? 'recebido' : 'recebida'}`;
  return nome
    ? `${meio} para ${nome}`
    : `${meio} ${pix ? 'enviado' : 'enviada'}`;
}

// ── Leitura completa ─────────────────────────────────────────────────────

export function lerComprovante(
  textoOriginal: string,
  { hoje, nomeUsuario }: ContextoLeitura,
): Leitura {
  const originais = separarLinhas(textoOriginal.normalize('NFC'));
  const linhas = originais.map((l) => corrigirOcr(normalizarTexto(l)));
  const texto = linhas.join('\n');

  const destino = lerNome(originais, linhas, ROTULOS_DESTINO);
  const origem = lerNome(originais, linhas, ROTULOS_ORIGEM);
  const loja =
    lerNome(originais, linhas, ROTULOS_LOJA) ??
    (CUPOM.test(texto) ? lerLoja(originais, linhas) : null);

  const valor = lerValor(linhas);
  const data = lerData(linhas, texto, hoje);
  const tipo = lerTipo(texto, origem, destino, nomeUsuario);
  // Em uma entrada interessa quem pagou; em uma saída, quem recebeu.
  const nome = tipo.valor === 'ENTRADA' ? origem : destino;
  const mensagem = lerMensagem(originais, linhas);
  const base = montarDescricao(texto, tipo.valor, nome, loja);

  const avisos: string[] = [];
  const agendado = /\b(agendamento|agendad[oa])\b/.test(texto);
  if (agendado)
    avisos.push(
      'Parece um agendamento: confirme se o pagamento já aconteceu antes de salvar.',
    );
  if (
    /\b(estorn(o|ad[oa])|devolvid[oa]|devolucao|cancelad[oa]|nao (foi )?(realizad|concluid|efetuad)[oa]|recusad[oa])\b/.test(
      texto,
    )
  )
    avisos.push(
      'O comprovante fala em devolução, cancelamento ou falha: confira se o dinheiro saiu mesmo.',
    );
  if (tipo.entreContas)
    avisos.push(
      'Parece uma transferência entre contas suas: escolha se é receita ou despesa desta conta.',
    );

  const conferir: CampoLido[] = [];
  if (!valor.certo) conferir.push('valor');
  if (!data.certo || agendado) conferir.push('data');
  if (!tipo.certo) conferir.push('tipoTransacao');
  if (!nome && !loja && !mensagem) conferir.push('descricao');

  return {
    valor: valor.valor,
    data: data.valor,
    tipoTransacao: tipo.valor,
    descricao: [base, mensagem].filter(Boolean).join(' – ').slice(0, 100),
    conferir,
    avisos,
  };
}

/**
 * Junta duas leituras do mesmo print. O OCR erra em pontos diferentes a cada
 * leitura: o que não bater volta em branco.
 */
export function compararLeituras(a: Leitura, b: Leitura): Leitura {
  const conferir = new Set<CampoLido>([...a.conferir, ...b.conferir]);
  function igual<T>(campo: CampoLido, x: T | null, y: T | null): T | null {
    if (x === y && x !== null) return x;
    conferir.add(campo);
    return null;
  }
  const mesmaDescricao =
    normalizarTexto(a.descricao) === normalizarTexto(b.descricao);
  if (!mesmaDescricao) conferir.add('descricao');
  return {
    valor: igual('valor', a.valor, b.valor),
    data: igual('data', a.data, b.data),
    tipoTransacao: igual('tipoTransacao', a.tipoTransacao, b.tipoTransacao),
    // Um nome com uma letra trocada ainda ajuda: fica, mas destacado.
    descricao: a.descricao || b.descricao,
    conferir: [...conferir],
    avisos: [...new Set([...a.avisos, ...b.avisos])],
  };
}
