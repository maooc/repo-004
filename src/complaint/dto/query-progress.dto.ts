import { IsString, IsNotEmpty } from 'class-validator';

export class QueryProgressDto {
  @IsString()
  @IsNotEmpty()
  queryCode: string;
}
