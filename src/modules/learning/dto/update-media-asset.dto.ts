import { PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsOptional } from 'class-validator';
import { CreateMediaAssetDto } from './create-media-asset.dto';

export class UpdateMediaAssetDto extends PartialType(CreateMediaAssetDto) {
  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}
