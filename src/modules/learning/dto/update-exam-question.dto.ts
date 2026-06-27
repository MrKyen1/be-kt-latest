import { IsInt, IsNumber, IsOptional, Min } from 'class-validator';

export class UpdateExamQuestionDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  score?: number;
}
