import { IsString, IsOptional, IsNotEmpty, MaxLength } from 'class-validator';

export class SubmitComplaintDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  complainantName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  complainantPhone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  category?: string;
}
