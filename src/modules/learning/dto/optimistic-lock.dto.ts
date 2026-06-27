import { IsDateString, IsOptional } from 'class-validator';

export class OptimisticLockDto {
  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}
