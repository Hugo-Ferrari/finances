import type { PDFParse as TipoPDFParse } from 'pdf-parse';

/** Máximo de páginas lidas: comprovantes têm 1 ou 2. */
const PAGINAS = 3;

/**
 * Carrega o leitor só quando chega um PDF, para um problema nele não derrubar a API inteira na subida.
 * O "pdf-parse/worker" vem primeiro: ele importa o @napi-rs/canvas (nativo) de forma explícita, então a
 * Vercel o inclui na função; sem ele o pdf-parse quebra ao carregar ("DOMMatrix is not defined").
 */
function carregarLeitor(): {
  PDFParse: typeof TipoPDFParse;
  CanvasFactory: object;
} {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { CanvasFactory } = require('pdf-parse/worker') as {
    CanvasFactory: object;
  };
  const { PDFParse } = require('pdf-parse') as {
    PDFParse: typeof TipoPDFParse;
  };
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { PDFParse, CanvasFactory };
}

/**
 * Texto de um PDF. Retorna string vazia quando o PDF não tem texto
 * (escaneado) ou não pode ser lido; nesse caso quem chama usa a IA.
 */
export async function extrairTextoPdf(arquivo: Buffer): Promise<string> {
  let leitor: TipoPDFParse | undefined;
  try {
    const { PDFParse, CanvasFactory } = carregarLeitor();
    leitor = new PDFParse({ data: new Uint8Array(arquivo), CanvasFactory });
    const resultado = await leitor.getText({ first: PAGINAS });
    return resultado.text.replace(/^-- \d+ of \d+ --$/gm, '');
  } catch {
    return '';
  } finally {
    await leitor?.destroy().catch(() => undefined);
  }
}
