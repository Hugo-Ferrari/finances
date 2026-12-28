import { Module } from '@nestjs/common';
import { PlanejamentoModule } from '../planejamento/planejamento.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificacaoController } from './notificacao.controller';
import { NotificacaoService } from './notificacao.service';

@Module({
  imports: [PrismaModule, PlanejamentoModule],
  controllers: [NotificacaoController],
  providers: [NotificacaoService],
})
export class NotificacaoModule {}
