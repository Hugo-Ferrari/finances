import { Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { MetasService } from './metas.service';

type AuthenticatedRequest = Request & { user: { id: number } };

@Controller('metas')
export class MetasController {
  constructor(private readonly service: MetasService) {}

  @Get()
  resumo(@Req() req: AuthenticatedRequest) {
    return this.service.resumo(req.user.id);
  }

  @Post('conquistas/vistas')
  @HttpCode(200)
  marcarVistas(@Req() req: AuthenticatedRequest) {
    return this.service.marcarVistas(req.user.id);
  }
}
