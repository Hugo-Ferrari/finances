import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ResumoController } from './resumo.controller';
import { ResumoService } from './resumo.service';

@Module({
  imports: [PrismaModule],
  controllers: [ResumoController],
  providers: [ResumoService],
})
export class ResumoModule {}
