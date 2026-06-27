import { IsInt, IsNumber, IsUUID, Min } from 'class-validator';

export class AttachQuestionToExamDto {
  @IsUUID()
  questionId!: string;

  @IsInt()
  @Min(0)
  orderIndex!: number;

  @IsNumber()
  @Min(0.01)
  score!: number;
}
