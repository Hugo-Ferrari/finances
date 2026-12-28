import { Type } from 'class-transformer';
import {
  IsDefined,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * Só os serviços de push dos navegadores: o servidor faz uma requisição para
 * este endereço, então aceitar qualquer um permitiria usá-lo contra terceiros.
 */
export const SERVICO_DE_PUSH =
  /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\/[^\s]+$/i;

class ChavesDto {
  @Matches(/^[\w-]{80,100}={0,2}$/)
  p256dh!: string;

  @Matches(/^[\w-]{16,32}={0,2}$/)
  auth!: string;
}

export class CancelarInscricaoDto {
  @IsString()
  @MaxLength(1000)
  @Matches(SERVICO_DE_PUSH, { message: 'endpoint inválido' })
  endpoint!: string;
}

export class InscricaoDto extends CancelarInscricaoDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => ChavesDto)
  keys!: ChavesDto;
}
