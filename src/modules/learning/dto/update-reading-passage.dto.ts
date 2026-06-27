import { PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsOptional } from 'class-validator';
import { CreateReadingPassageDto } from './create-reading-passage.dto';

export class UpdateReadingPassageDto extends PartialType(
  CreateReadingPassageDto,
) {
  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}
