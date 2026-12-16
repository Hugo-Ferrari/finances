import { Module } from '@nestjs/common';
import { TransacaoService } from './transacao.service';
import { TransacaoController } from './transacao.controller';
import { TransacaoRepository } from './transacao.repository';
import { PrismaModule } from '../prisma/prisma.module';
import { ContaModule } from '../conta/conta.module';

@Module({
  controllers: [TransacaoController],
  imports: [PrismaModule, ContaModule],
  providers: [TransacaoService, TransacaoRepository],
  exports: [TransacaoService],
})
export class TransacaoModule {}
