import {
  ArrayMinSize,
  IsInt,
  IsDateString,
  IsEmail,
  IsArray,
  Matches,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateUserTeacherProfileDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  yearsOfExperience?: number;

  @IsString()
  description!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  classIds!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  specializationIds!: string[];
}

export class CreateUserStudentProfileDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID(undefined, { each: true })
  classIds!: string[];
}

export class CreateUserDto {
  @IsString()
  code!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  fullName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsString()
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsUUID()
  roleId!: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  startDate!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateUserTeacherProfileDto)
  teacherProfile?: CreateUserTeacherProfileDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateUserStudentProfileDto)
  studentProfile?: CreateUserStudentProfileDto;
}
