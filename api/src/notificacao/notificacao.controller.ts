import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { CancelarInscricaoDto, InscricaoDto } from './dto/notificacao.dto';
import { NotificacaoService } from './notificacao.service';

type AuthenticatedRequest = Request & { user: { id: number } };

function segredoConfere(recebido: string | undefined): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || !recebido) return false;
  const resumo = (t: string) => createHash('sha256').update(t).digest();
  return timingSafeEqual(resumo(recebido), resumo(`Bearer ${segredo}`));
}

@Controller('notificacao')
export class NotificacaoController {
  constructor(private readonly service: NotificacaoService) {}

  @Get()
  listar(@Req() req: AuthenticatedRequest) {
    return this.service.listar(req.user.id);
  }

  @Post('lidas')
  @HttpCode(200)
  marcarLidas(@Req() req: AuthenticatedRequest) {
    return this.service.marcarLidas(req.user.id);
  }

  @Get('chave')
  chave() {
    return this.service.chavePublica();
  }

  @Post('inscricao')
  @HttpCode(200)
  inscrever(@Req() req: AuthenticatedRequest, @Body() dto: InscricaoDto) {
    return this.service.inscrever(req.user.id, dto);
  }

  @Post('inscricao/cancelar')
  @HttpCode(200)
  cancelar(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CancelarInscricaoDto,
  ) {
    return this.service.cancelar(req.user.id, dto.endpoint);
  }

  @Post('verificar')
  @HttpCode(200)
  verificar(@Req() req: AuthenticatedRequest) {
    return this.service.verificar(req.user.id);
  }

  @Post('teste')
  @HttpCode(200)
  testar(@Req() req: AuthenticatedRequest) {
    return this.service.testar(req.user.id);
  }

  /** Chamada uma vez por dia pela Vercel (crons em vercel.json) com o CRON_SECRET. */
  @Public()
  @Get('enviar')
  enviar(@Headers('authorization') autorizacao?: string) {
    if (!segredoConfere(autorizacao)) throw new UnauthorizedException();
    return this.service.enviarPendentes();
  }
}
