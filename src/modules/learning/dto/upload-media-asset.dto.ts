import { IsOptional, IsString } from 'class-validator';

export class UploadMediaAssetDto {
  @IsOptional()
  @IsString()
  altText?: string;
}
