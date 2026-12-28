import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ThrottlerPorContaGuard } from '../common/guards/throttler-por-conta.guard';
import { TAMANHO_MAXIMO_ARQUIVO } from './comprovante.constants';
import { ComprovanteService } from './comprovante.service';
import { TextoComprovanteDto } from './dto/comprovante.dto';

type RequisicaoAutenticada = Request & { user: { id: number } };

@Controller('comprovante')
@UseGuards(ThrottlerPorContaGuard)
@Throttle({ default: { limit: 60, ttl: 60 * 60_000 } })
export class ComprovanteController {
  constructor(private readonly service: ComprovanteService) {}

  /** PDF: o texto é extraído aqui e o arquivo é descartado. */
  @Post('pdf')
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('arquivo', {
      limits: { fileSize: TAMANHO_MAXIMO_ARQUIVO },
    }),
  )
  pdf(
    @Req() req: RequisicaoAutenticada,
    @UploadedFile() arquivo?: Express.Multer.File,
  ) {
    if (!arquivo) throw new BadRequestException('Nenhum arquivo enviado.');
    if (arquivo.buffer.subarray(0, 1024).indexOf('%PDF-') < 0) {
      throw new BadRequestException('Formato inválido. Envie um PDF.');
    }
    return this.service.lerPdf(req.user.id, arquivo.buffer);
  }

  /** Print: a imagem é lida no navegador e só o texto chega aqui. */
  @Post('texto')
  @HttpCode(200)
  texto(@Req() req: RequisicaoAutenticada, @Body() dto: TextoComprovanteDto) {
    return this.service.lerTextos(req.user.id, dto.textos);
  }
}
