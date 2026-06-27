import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class ReorderCurriculumExamItemDto {
  @IsUUID()
  examId!: string;

  @IsInt()
  @Min(0)
  orderIndex!: number;
}

export class ReorderCurriculumExamsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReorderCurriculumExamItemDto)
  items!: ReorderCurriculumExamItemDto[];
}
