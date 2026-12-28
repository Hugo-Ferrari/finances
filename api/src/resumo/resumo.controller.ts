import { Body, Controller, Get, Put, Query, Req } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { ResumoService } from './resumo.service';

type AuthenticatedRequest = Request & { user: { id: number } };

export class DecidirAssinaturaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  chave!: string;

  @IsIn(['CONFIRMADA', 'IGNORADA', 'PENDENTE'])
  status!: 'CONFIRMADA' | 'IGNORADA' | 'PENDENTE';
}

@Controller('resumo')
export class ResumoController {
  constructor(private readonly service: ResumoService) {}

  @Get('mes')
  doMes(@Req() req: AuthenticatedRequest, @Query('mes') mes?: string) {
    return this.service.doMes(req.user.id, mes);
  }

  @Get('assinaturas')
  assinaturas(@Req() req: AuthenticatedRequest) {
    return this.service.assinaturas(req.user.id);
  }

  @Put('assinaturas')
  decidir(@Req() req: AuthenticatedRequest, @Body() dto: DecidirAssinaturaDto) {
    return this.service.decidir(req.user.id, dto.chave, dto.status);
  }
}
