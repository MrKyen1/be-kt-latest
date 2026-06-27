import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
// import { Permissions } from 'src/common/decorators/permissions.decorator';
import { type RequestUser } from 'src/common/types/request-user.type';
import {
  CreateCurriculumAssignmentDto,
  TeacherCurriculumAssignmentQueryDto,
} from '../dto/teacher-curriculum-assignment.dto';
import {
  CreateExamAssignmentDto,
  TeacherAssignmentAttemptsQueryDto,
  TeacherExamAssignmentQueryDto,
} from '../dto/teacher-exam-assignment.dto';
import { TeacherCurriculumAssignmentsService } from '../services/teacher-curriculum-assignments.service';
import { TeacherExamAssignmentsService } from '../services/teacher-exam-assignments.service';

@ApiBearerAuth()
@ApiTags('Learning - Teacher')
// @Permissions('learning.assign')
@Controller('learning/teacher')
export class TeacherLearningController {
  constructor(
    private readonly teacherAssignmentsService: TeacherExamAssignmentsService,
    private readonly teacherCurriculumAssignmentsService: TeacherCurriculumAssignmentsService,
  ) {}

  @Post('curriculum-assignments')
  createCurriculumAssignment(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateCurriculumAssignmentDto,
  ) {
    return this.teacherCurriculumAssignmentsService.create(user, dto);
  }

  @Get('curriculum-assignments')
  findCurriculumAssignments(
    @CurrentUser() user: RequestUser,
    @Query() query: TeacherCurriculumAssignmentQueryDto,
  ) {
    return this.teacherCurriculumAssignmentsService.findAll(user, query);
  }

  @Get('curriculum-assignments/:id')
  findCurriculumAssignment(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.teacherCurriculumAssignmentsService.findOne(user, id);
  }

  @Delete('curriculum-assignments/:id')
  cancelCurriculumAssignment(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.teacherCurriculumAssignmentsService.cancel(user, id);
  }

  @Get('curriculum-assignments/:id/analytics')
  curriculumAssignmentAnalytics(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.teacherCurriculumAssignmentsService.analytics(user, id);
  }

  @Post('exam-assignments')
  createAssignment(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateExamAssignmentDto,
  ) {
    return this.teacherAssignmentsService.create(user, dto);
  }

  @Get('exam-assignments')
  findAssignments(
    @CurrentUser() user: RequestUser,
    @Query() query: TeacherExamAssignmentQueryDto,
  ) {
    return this.teacherAssignmentsService.findAll(user, query);
  }

  @Get('exam-assignments/:id')
  findAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.teacherAssignmentsService.findOne(user, id);
  }

  @Delete('exam-assignments/:id')
  cancelAssignment(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.teacherAssignmentsService.cancel(user, id);
  }

  @Get('exam-assignments/:id/attempts')
  findAssignmentAttempts(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Query() query: TeacherAssignmentAttemptsQueryDto,
  ) {
    return this.teacherAssignmentsService.findAttempts(user, id, query);
  }

  @Get('exam-assignments/:id/analytics')
  assignmentAnalytics(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
  ) {
    return this.teacherAssignmentsService.analytics(user, id);
  }
}
