import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class AssignCaseDto {
  @IsString()
  @IsNotEmpty()
  caseId: string;

  @IsString()
  @IsNotEmpty()
  handlerUnitId: string;

  @IsString()
  @IsOptional()
  category?: string;
}
