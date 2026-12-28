import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  // Não recarregar a página quando a internet volta: o reload interrompia
  // o envio da fila offline (transação duplicada) e fazia a tela "piscar".
  // A sincronização é feita pelo useOfflineSync.
  reloadOnOnline: false,
  // O leitor de prints tem vários MB: só baixa quando a pessoa usa.
  globPublicPatterns: ["icons/**/*"],
});

const BACKEND_URL =
  process.env.BACKEND_URL ?? "https://finances-qddd.vercel.app";

const nextConfig = {
  env: {
    NEXT_PUBLIC_API_MODE:
      process.env.VERCEL === "1" ? "same-origin" : "direct",
  },
  async redirects() {
    // Endereço antigo da leitura de comprovantes.
    return [{ source: "/ia", destination: "/comprovante", permanent: false }];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
};

export default withSerwist(nextConfig);