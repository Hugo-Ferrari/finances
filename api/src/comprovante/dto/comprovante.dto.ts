import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
} from 'class-validator';
import { TAMANHO_MAXIMO_TEXTO, TipoTransacao } from '../comprovante.constants';
import { CampoLido } from '../leitura';

export class TextoComprovanteDto {
  /** Leituras do mesmo print (o navegador lê duas vezes para comparar). */
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @IsString({ each: true })
  @MaxLength(TAMANHO_MAXIMO_TEXTO, { each: true })
  textos!: string[];
}

/** Campos nulos não puderam ser lidos com certeza: a pessoa preenche. */
export class ResultadoComprovante {
  tipoTransacao!: TipoTransacao | null;
  valor!: number | null;
  /** YYYY-MM-DD */
  data!: string | null;
  descricao!: string;
  categoriaId!: number | null;
  categoriaNome!: string | null;
  banco!: string | null;
  /** Campos em branco ou preenchidos sem confirmação: a tela destaca. */
  conferir!: CampoLido[];
  avisos!: string[];
  origem!: 'pdf' | 'print';
}
