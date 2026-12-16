import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ContaModule } from '../conta/conta.module';
import { CaixinhaController } from './caixinha.controller';
import { CaixinhaService } from './caixinha.service';

@Module({
  imports: [PrismaModule, ContaModule],
  controllers: [CaixinhaController],
  providers: [CaixinhaService],
  exports: [CaixinhaService],
})
export class CaixinhaModule {}
