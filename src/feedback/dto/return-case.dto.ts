import { IsString, IsNotEmpty } from 'class-validator';

export class ReturnCaseDto {
  @IsString()
  @IsNotEmpty()
  caseId: string;

  @IsString()
  @IsNotEmpty()
  reason: string;
}
