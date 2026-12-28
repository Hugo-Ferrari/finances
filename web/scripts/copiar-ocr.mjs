// Copia o leitor de imagens (Tesseract) para public/ocr. Assim ele é servido pelo
// próprio FinLogic, sem baixar nada de terceiros. Roda antes do dev e do build.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pasta = (pacote) => dirname(require.resolve(`${pacote}/package.json`));
const destino = join(import.meta.dirname, "..", "public", "ocr");
mkdirSync(destino, { recursive: true });

const core = dirname(
  createRequire(join(pasta("tesseract.js"), "package.json")).resolve("tesseract.js-core/package.json"),
);
const arquivos = [
  join(pasta("tesseract.js"), "dist", "worker.min.js"),
  // O navegador baixa só um destes, conforme o que o processador suporta.
  join(core, "tesseract-core-lstm.wasm.js"),
  join(core, "tesseract-core-simd-lstm.wasm.js"),
  join(core, "tesseract-core-relaxedsimd-lstm.wasm.js"),
  join(pasta("@tesseract.js-data/por"), "4.0.0_best_int", "por.traineddata.gz"),
];
for (const arquivo of arquivos) copyFileSync(arquivo, join(destino, arquivo.split(/[\\/]/).pop()));
