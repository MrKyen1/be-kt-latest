import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  ContentStatus,
  MediaType,
  QuestionType,
} from '../enums/learning.enums';

export class LearningListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive = true;

  @IsOptional()
  @IsString()
  sortBy = 'createdAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC', 'asc', 'desc'])
  sortOrder: 'ASC' | 'DESC' | 'asc' | 'desc' = 'DESC';
}

export class LevelQueryDto extends LearningListQueryDto {}
export class SkillQueryDto extends LearningListQueryDto {}
export class TagQueryDto extends LearningListQueryDto {}

export class TopicQueryDto extends LearningListQueryDto {
  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class ReadingPassageQueryDto extends LearningListQueryDto {
  @IsOptional()
  @IsUUID()
  levelId?: string;
}

export class MediaAssetQueryDto extends LearningListQueryDto {
  @IsOptional()
  @IsEnum(MediaType)
  type?: MediaType;
}

export class ExamQueryDto extends LearningListQueryDto {
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;
}

export class CurriculumQueryDto extends ExamQueryDto {
  @IsOptional()
  @IsUUID()
  levelId?: string;
}

export class QuestionQueryDto extends LearningListQueryDto {
  @IsOptional()
  @IsEnum(QuestionType)
  type?: QuestionType;

  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @IsOptional()
  @IsUUID()
  skillId?: string;

  @IsOptional()
  @IsUUID()
  levelId?: string;

  @IsOptional()
  @IsUUID()
  topicId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }): string[] | undefined => {
    if (typeof value === 'string') return value.split(',').filter(Boolean);
    if (Array.isArray(value))
      return value.filter((item) => typeof item === 'string');
    return undefined;
  })
  @IsUUID(undefined, { each: true })
  tagIds?: string[];
}
