import { IsInt, IsNumber, IsOptional, IsPositive } from 'class-validator';

export class CreateOrcamento {
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  valor!: number;

  @IsInt()
  categoriaId!: number;
}

export class UpdateOrcamento {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  valor?: number;
}
