import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CloseCaseDto {
  @IsString()
  @IsNotEmpty()
  caseId: string;

  @IsString()
  @IsOptional()
  visitResult?: string;

  @IsString()
  @IsOptional()
  satisfaction?: string;
}
