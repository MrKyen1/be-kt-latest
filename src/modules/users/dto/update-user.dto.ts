import {
  ArrayMinSize,
  IsDateString,
  IsEmail,
  IsArray,
  IsInt,
  Matches,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateUserTeacherProfileDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  yearsOfExperience?: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  classIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  specializationIds?: string[];
}

export class UpdateUserStudentProfileDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  classIds?: string[];
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsUUID()
  roleId?: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateUserTeacherProfileDto)
  teacherProfile?: UpdateUserTeacherProfileDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateUserStudentProfileDto)
  studentProfile?: UpdateUserStudentProfileDto;
}
