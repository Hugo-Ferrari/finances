/**
 * Leitura de prints no próprio aparelho (Tesseract, sem IA generativa e sem
 * enviar a imagem). O print é lido duas vezes, com tratamentos diferentes: a
 * API compara os dois textos e deixa em branco o que não bater.
 */
const LARGURA_IDEAL = 1600;
const AMPLIACAO_MAXIMA = 3;
const PIXELS_MAXIMOS = 12_000_000;

type Tratamento = "cinza" | "preto-e-branco";

/**
 * Preto e branco comparando cada ponto com a média ao redor dele. Um limiar
 * único para a imagem toda apagaria os rótulos em cinza-claro, comuns nos apps.
 */
function binarizar(cinzas: Uint8Array, largura: number, altura: number): Uint8Array {
  const raio = Math.round(largura / 45);
  const colunas = largura + 1;
  // Soma acumulada: a média de qualquer janela sai com quatro consultas.
  const soma = new Uint32Array(colunas * (altura + 1));
  for (let y = 0; y < altura; y++) {
    let linha = 0;
    for (let x = 0; x < largura; x++) {
      linha += cinzas[y * largura + x];
      soma[(y + 1) * colunas + x + 1] = soma[y * colunas + x + 1] + linha;
    }
  }
  const saida = new Uint8Array(cinzas.length);
  for (let y = 0; y < altura; y++) {
    const y1 = Math.max(0, y - raio);
    const y2 = Math.min(altura, y + raio + 1);
    for (let x = 0; x < largura; x++) {
      const x1 = Math.max(0, x - raio);
      const x2 = Math.min(largura, x + raio + 1);
      const total =
        soma[y2 * colunas + x2] - soma[y1 * colunas + x2] - soma[y2 * colunas + x1] + soma[y1 * colunas + x1];
      const media = total / ((y2 - y1) * (x2 - x1));
      saida[y * largura + x] = cinzas[y * largura + x] < media * 0.85 ? 0 : 255;
    }
  }
  return saida;
}

function preparar(imagem: ImageBitmap, tratamento: Tratamento): HTMLCanvasElement {
  // Tamanhos diferentes em cada leitura, para o OCR não repetir o mesmo erro.
  const alvo = tratamento === "cinza" ? LARGURA_IDEAL : LARGURA_IDEAL * 1.25;
  const escala = Math.min(
    Math.max(alvo / imagem.width, 0.5),
    AMPLIACAO_MAXIMA,
    Math.sqrt(PIXELS_MAXIMOS / (imagem.width * imagem.height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(imagem.width * escala);
  canvas.height = Math.round(imagem.height * escala);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas indisponível");
  // PNG com transparência ficaria com fundo preto.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);

  const dados = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = dados.data;
  const cinzas = new Uint8Array(px.length / 4);
  let soma = 0;
  for (let i = 0; i < cinzas.length; i++) {
    cinzas[i] = (px[i * 4] * 299 + px[i * 4 + 1] * 587 + px[i * 4 + 2] * 114) / 1000;
    soma += cinzas[i];
  }
  // Print em modo escuro: inverte, porque o OCR espera letra escura em fundo claro.
  if (soma / cinzas.length < 110) {
    for (let i = 0; i < cinzas.length; i++) cinzas[i] = 255 - cinzas[i];
  }
  const finais =
    tratamento === "preto-e-branco" ? binarizar(cinzas, canvas.width, canvas.height) : cinzas;
  for (let i = 0; i < finais.length; i++) {
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = finais[i];
  }
  ctx.putImageData(dados, 0, 0);
  return canvas;
}

/** Os dois textos lidos do print. `aoProgredir` recebe de 0 a 1. */
export async function lerPrint(
  arquivo: File,
  aoProgredir: (fracao: number) => void,
): Promise<string[]> {
  const imagem = await createImageBitmap(arquivo);
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  let leitura = 0;
  const worker = await createWorker("por", OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === "recognizing text") aoProgredir((leitura + m.progress) / 2);
    },
  });
  try {
    const textos: string[] = [];
    for (const tratamento of ["cinza", "preto-e-branco"] as const) {
      await worker.setParameters({
        tessedit_pageseg_mode: tratamento === "cinza" ? PSM.SINGLE_COLUMN : PSM.SINGLE_BLOCK,
        // 2 = Sauvola: limiar local do próprio Tesseract, pelo mesmo motivo.
        ...({ thresholding_method: "2" } as object),
      });
      const { data } = await worker.recognize(preparar(imagem, tratamento));
      textos.push(data.text.slice(0, 20_000));
      leitura++;
    }
    return textos;
  } finally {
    imagem.close();
    await worker.terminate();
  }
}
