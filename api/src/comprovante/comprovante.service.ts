import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { hojeNoBrasil } from '../common/datas';
import { BANCOS_TESTADOS, identificarBanco } from './bancos';
import { categoriaPorHistorico } from './categoria-historico';
import { ResultadoComprovante } from './dto/comprovante.dto';
import { compararLeituras, Leitura, lerComprovante } from './leitura';
import { extrairTextoPdf } from './texto-pdf';

/** Transações recentes usadas para sugerir a categoria. */
const HISTORICO_CATEGORIAS = 300;

/**
 * Lê comprovantes por regras, sem IA. Nada do comprovante é gravado: o arquivo
 * e o texto existem só na memória durante a leitura.
 */
@Injectable()
export class ComprovanteService {
  constructor(private readonly prisma: PrismaService) {}

  async lerPdf(usuarioId: number, arquivo: Buffer) {
    const texto = await extrairTextoPdf(arquivo);
    if (!texto.trim()) {
      throw new UnprocessableEntityException(
        'Este PDF não tem texto para ler (é uma imagem). Envie um print do comprovante.',
      );
    }
    return this.ler(usuarioId, [texto], 'pdf');
  }

  lerTextos(usuarioId: number, textos: string[]) {
    return this.ler(usuarioId, textos, 'print');
  }

  private async ler(
    usuarioId: number,
    textos: string[],
    origem: 'pdf' | 'print',
  ): Promise<ResultadoComprovante> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { nome: true },
    });
    const contexto = { hoje: hojeNoBrasil(), nomeUsuario: usuario?.nome };
    const [primeira, segunda] = textos.map((t) => lerComprovante(t, contexto));
    const leitura: Leitura = segunda
      ? compararLeituras(primeira, segunda)
      : primeira;

    const { valor, data, tipoTransacao } = leitura;
    if (valor === null && data === null && tipoTransacao === null) {
      throw new UnprocessableEntityException(
        'Não encontramos dados de pagamento neste arquivo.',
      );
    }

    const bancos = new Set(textos.map(identificarBanco));
    const banco = bancos.size === 1 ? [...bancos][0] : null;
    const categoria = await this.categoriaSugerida(
      usuarioId,
      leitura.descricao,
    );
    const avisos = [...leitura.avisos];
    if (!banco || !BANCOS_TESTADOS.includes(banco)) {
      avisos.push(
        banco
          ? `Ainda não testamos comprovantes reais do ${banco}: confira todos os campos.`
          : 'Não reconhecemos o banco: confira todos os campos.',
      );
    }

    return {
      ...leitura,
      categoriaId: categoria?.id ?? null,
      categoriaNome: categoria?.nome ?? null,
      banco,
      avisos,
      origem,
    };
  }

  private async categoriaSugerida(usuarioId: number, descricao: string) {
    const historico = await this.prisma.transacao.findMany({
      where: {
        conta: { usuarioId },
        categoriaId: { not: null },
        descricao: { not: null },
      },
      select: {
        descricao: true,
        categoriaId: true,
        categoria: { select: { id: true, nome: true } },
      },
      orderBy: [{ data: 'desc' }, { id: 'desc' }],
      take: HISTORICO_CATEGORIAS,
    });
    const id = categoriaPorHistorico(descricao, historico);
    return historico.find((t) => t.categoriaId === id)?.categoria ?? null;
  }
}
