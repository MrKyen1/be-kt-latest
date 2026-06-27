import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { ContentStatus } from '../enums/learning.enums';

export class CreateCurriculumDto {
  @IsString()
  code!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  levelId?: string;

  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;
}
