import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { ContentStatus } from '../enums/learning.enums';

export class UpdateContentStatusDto {
  @IsEnum(ContentStatus)
  status!: ContentStatus;

  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}
