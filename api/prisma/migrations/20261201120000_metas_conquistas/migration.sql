-- AlterTable
ALTER TABLE "Caixinha" ADD COLUMN     "dataAlvo" TIMESTAMP(3),
ADD COLUMN     "valorMeta" DECIMAL(65,30);

-- CreateTable
CREATE TABLE "Conquista" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "desbloqueadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vista" BOOLEAN NOT NULL DEFAULT false,
    "usuarioId" INTEGER NOT NULL,

    CONSTRAINT "Conquista_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Conquista_usuarioId_codigo_key" ON "Conquista"("usuarioId", "codigo");

-- AddForeignKey
ALTER TABLE "Conquista" ADD CONSTRAINT "Conquista_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
