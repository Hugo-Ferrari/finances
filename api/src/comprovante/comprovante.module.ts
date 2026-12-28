import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ComprovanteController } from './comprovante.controller';
import { ComprovanteService } from './comprovante.service';

@Module({
  imports: [PrismaModule],
  controllers: [ComprovanteController],
  providers: [ComprovanteService],
})
export class ComprovanteModule {}
