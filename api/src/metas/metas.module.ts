import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { CaixinhaModule } from 'src/caixinha/caixinha.module';
import { MetasController } from './metas.controller';
import { MetasService } from './metas.service';

@Module({
  imports: [PrismaModule, CaixinhaModule],
  controllers: [MetasController],
  providers: [MetasService],
})
export class MetasModule {}
